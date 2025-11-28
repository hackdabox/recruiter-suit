const express = require('express');
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');
const router = express.Router();

const execPromise = promisify(exec);

/**
 * POST /api/outlook/open-inbox
 * Open Outlook desktop app and navigate to specific email account's inbox
 */
router.post('/open-inbox', async (req, res) => {
  try {
    const { emailId } = req.body;
    console.log(`📧 Opening Outlook inbox for: ${emailId || 'default account'}...`);

    const tempDir = path.join(__dirname, '../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, 'open-outlook-inbox.ps1');
    
    const powershellScript = `
Add-Type -AssemblyName Microsoft.Office.Interop.Outlook

try {
    # Get or create Outlook application
    $outlook = New-Object -ComObject Outlook.Application -ErrorAction Stop
    
    # Get namespace
    $namespace = $outlook.GetNamespace("MAPI")
    
    # Try to find the specific email account
    $targetStore = $null
    $stores = $namespace.Stores
    
    ${emailId ? `
    # Look for specific email account
    foreach ($store in $stores) {
        if ($store.DisplayName -like "*${emailId}*") {
            $targetStore = $store
            break
        }
    }
    ` : `
    # Use default account (first store)
    if ($stores.Count -gt 0) {
        $targetStore = $stores.Item(1)
    }
    `}
    
    if ($targetStore) {
        # Get inbox folder
        $inbox = $targetStore.GetDefaultFolder(6)
        
        # Display inbox in Outlook
        $inbox.Display()
        
        @{
            success = $true
            message = "Outlook inbox opened for: " + $targetStore.DisplayName
            account = $targetStore.DisplayName
        } | ConvertTo-Json -Compress
    } else {
        @{
            success = $false
            error = "Email account not found: ${emailId}"
        } | ConvertTo-Json -Compress
    }
    
} catch {
    @{
        success = $false
        error = "Failed to open Outlook: " + $_.Exception.Message
    } | ConvertTo-Json -Compress
}
`;

    await fs.writeFile(scriptPath, powershellScript, 'utf8');

    const { stdout } = await execPromise(
      `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { maxBuffer: 1024 * 1024 * 5, timeout: 15000 }
    );

    await fs.unlink(scriptPath).catch(() => {});

    const result = JSON.parse(stdout.trim());
    
    if (!result.success) {
      return res.status(404).json(result);
    }

    console.log(`✅ Opened inbox for: ${result.account}`);
    res.json(result);

  } catch (error) {
    console.error('❌ Error opening Outlook inbox:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to open Outlook inbox'
    });
  }
});

/**
 * POST /api/outlook/get-accounts
 * Get list of email accounts configured in Outlook
 */
router.post('/get-accounts', async (req, res) => {
  try {
    console.log('📋 Getting Outlook accounts...');

    const tempDir = path.join(__dirname, '../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, 'get-accounts.ps1');
    
    const powershellScript = `
Add-Type -AssemblyName Microsoft.Office.Interop.Outlook

try {
    $outlook = New-Object -ComObject Outlook.Application -ErrorAction Stop
    $namespace = $outlook.GetNamespace("MAPI")
    
    $accounts = @()
    $stores = $namespace.Stores
    
    foreach ($store in $stores) {
        $accounts += @{
            name = $store.DisplayName
            type = $store.ExchangeStoreType
        }
    }
    
    @{
        success = $true
        accounts = $accounts
    } | ConvertTo-Json -Depth 3 -Compress
    
} catch {
    @{
        success = $false
        error = $_.Exception.Message
    } | ConvertTo-Json -Compress
}
`;

    await fs.writeFile(scriptPath, powershellScript, 'utf8');

    const { stdout } = await execPromise(
      `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { maxBuffer: 1024 * 1024 * 5, timeout: 10000 }
    );

    await fs.unlink(scriptPath).catch(() => {});

    const result = JSON.parse(stdout.trim());
    res.json(result);

  } catch (error) {
    console.error('❌ Error getting accounts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get Outlook accounts'
    });
  }
});

/**
 * POST /api/outlook/open-and-select
 * Open file picker to select PDF/DOC from anywhere (including Outlook attachments folder)
 */
router.post('/open-and-select', async (req, res) => {
  try {
    console.log('📂 Opening file picker for job description...');

    const tempDir = path.join(__dirname, '../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, 'file-picker.ps1');
    
    // PowerShell script to show file picker dialog
    const powershellScript = `
Add-Type -AssemblyName System.Windows.Forms

# Create OpenFileDialog
$FileBrowser = New-Object System.Windows.Forms.OpenFileDialog
$FileBrowser.Filter = "Job Description Files (*.pdf;*.doc;*.docx)|*.pdf;*.doc;*.docx|All Files (*.*)|*.*"
$FileBrowser.Title = "Select Job Description File"
$FileBrowser.Multiselect = $false

# Set initial directory to Outlook temp folder where attachments are often saved
$outlookTempPath = [System.IO.Path]::Combine($env:LOCALAPPDATA, "Microsoft", "Windows", "INetCache", "Content.Outlook")
if (Test-Path $outlookTempPath) {
    $FileBrowser.InitialDirectory = $outlookTempPath
} else {
    $FileBrowser.InitialDirectory = [Environment]::GetFolderPath("MyDocuments")
}

$result = $FileBrowser.ShowDialog()

if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
    $selectedFile = $FileBrowser.FileName
    @{
        success = $true
        filePath = $selectedFile
        fileName = [System.IO.Path]::GetFileName($selectedFile)
    } | ConvertTo-Json -Compress
} else {
    @{
        success = $false
        error = "No file selected"
    } | ConvertTo-Json -Compress
}
`;

    await fs.writeFile(scriptPath, powershellScript, 'utf8');

    const { stdout } = await execPromise(
      `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { maxBuffer: 1024 * 1024 * 5, timeout: 120000 } // 2 minute timeout for user to select file
    );

    await fs.unlink(scriptPath).catch(() => {});

    const result = JSON.parse(stdout.trim());
    
    if (!result.success) {
      return res.status(400).json(result);
    }

    console.log(`✅ User selected: ${result.fileName}`);

    // Read the selected file
    const fileBuffer = await fs.readFile(result.filePath);
    const fileExt = path.extname(result.fileName).toLowerCase();
    
    // Set content type
    let contentType = 'application/octet-stream';
    if (fileExt === '.pdf') contentType = 'application/pdf';
    else if (fileExt === '.doc') contentType = 'application/msword';
    else if (fileExt === '.docx') contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    // Send file back to frontend
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
    res.send(fileBuffer);

  } catch (error) {
    console.error('❌ Error in file picker:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to open file picker'
    });
  }
});

/**
 * POST /api/outlook/open-app
 * Open Outlook desktop application on Windows
 */
router.post('/open-app', async (req, res) => {
  try {
    // Force open Outlook desktop app using PowerShell
    const psScript = `
      try {
        $outlook = New-Object -ComObject Outlook.Application -ErrorAction Stop
        $outlook.ActiveExplorer() | Out-Null
        Write-Host "SUCCESS"
      } catch {
        # Try to start Outlook executable
        $outlookPaths = @(
          "C:\\Program Files\\Microsoft Office\\root\\Office16\\OUTLOOK.EXE",
          "C:\\Program Files (x86)\\Microsoft Office\\root\\Office16\\OUTLOOK.EXE",
          "C:\\Program Files\\Microsoft Office\\Office16\\OUTLOOK.EXE",
          "C:\\Program Files (x86)\\Microsoft Office\\Office16\\OUTLOOK.EXE"
        )
        
        $found = $false
        foreach ($path in $outlookPaths) {
          if (Test-Path $path) {
            Start-Process $path
            $found = $true
            Write-Host "STARTED"
            break
          }
        }
        
        if (-not $found) {
          Write-Host "NOT_FOUND"
        }
      }
    `;
    
    const { stdout } = await execPromise(
      `powershell.exe -Command "${psScript.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`,
      { timeout: 10000 }
    );
    
    const result = stdout.trim();
    
    if (result.includes('SUCCESS') || result.includes('STARTED')) {
      res.json({ 
        success: true, 
        message: 'Outlook is ready' 
      });
    } else {
      res.status(500).json({ 
        success: false, 
        message: 'Outlook desktop application not found. Please make sure Microsoft Outlook is installed.' 
      });
    }
  } catch (error) {
    console.error('Error opening Outlook:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Could not open Outlook desktop application' 
    });
  }
});

/**
 * POST /api/outlook/get-attachments
 * Get list of emails with PDF/DOC attachments from Outlook
 */
router.post('/get-attachments', async (req, res) => {
  try {
    console.log('📎 Getting emails with attachments from Outlook...');

    const tempDir = path.join(__dirname, '../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, 'get-attachments.ps1');
    
    const powershellScript = `
Add-Type -AssemblyName Microsoft.Office.Interop.Outlook

try {
    $outlook = New-Object -ComObject Outlook.Application -ErrorAction Stop
    $namespace = $outlook.GetNamespace("MAPI")
    
    $stores = $namespace.Stores
    $emailsWithAttachments = @()
    
    foreach ($store in $stores) {
        try {
            $inbox = $store.GetDefaultFolder(6)
            $items = $inbox.Items
            
            # Get recent emails with attachments
            for ($i = 1; $i -le [Math]::Min(50, $items.Count); $i++) {
                $item = $items.Item($i)
                
                if ($item.Attachments.Count -gt 0) {
                    $attachments = @()
                    foreach ($att in $item.Attachments) {
                        $ext = [System.IO.Path]::GetExtension($att.FileName).ToLower()
                        if ($ext -match "\\.(pdf|doc|docx)$") {
                            $attachments += @{
                                name = $att.FileName
                                size = $att.Size
                                type = $ext
                            }
                        }
                    }
                    
                    if ($attachments.Count -gt 0) {
                        $emailsWithAttachments += @{
                            subject = $item.Subject
                            from = if ($item.SenderEmailAddress) { $item.SenderEmailAddress } else { $item.SenderName }
                            date = $item.ReceivedTime.ToString("yyyy-MM-dd HH:mm:ss")
                            attachments = $attachments
                            index = $i
                        }
                    }
                }
            }
        } catch {}
    }
    
    @{
        success = $true
        emails = $emailsWithAttachments | Select-Object -First 20
        count = $emailsWithAttachments.Count
    } | ConvertTo-Json -Depth 4 -Compress
    
} catch {
    @{
        success = $false
        error = $_.Exception.Message
    } | ConvertTo-Json -Compress
}
`;

    await fs.writeFile(scriptPath, powershellScript, 'utf8');

    const { stdout } = await execPromise(
      `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { maxBuffer: 1024 * 1024 * 5, timeout: 30000 }
    );

    await fs.unlink(scriptPath).catch(() => {});

    const result = JSON.parse(stdout.trim());
    
    if (!result.success) {
      return res.status(500).json(result);
    }

    res.json(result);

  } catch (error) {
    console.error('❌ Error getting attachments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get Outlook attachments'
    });
  }
});

/**
 * POST /api/outlook/download-attachment
 * Download a specific attachment from an Outlook email
 */
router.post('/download-attachment', async (req, res) => {
  try {
    const { emailIndex, attachmentName } = req.body;
    
    console.log(`📥 Downloading attachment: ${attachmentName} from email #${emailIndex}`);

    const tempDir = path.join(__dirname, '../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, 'download-attachment.ps1');
    const outputPath = path.join(tempDir, attachmentName);
    
    const powershellScript = `
Add-Type -AssemblyName Microsoft.Office.Interop.Outlook

try {
    $outlook = New-Object -ComObject Outlook.Application -ErrorAction Stop
    $namespace = $outlook.GetNamespace("MAPI")
    
    $stores = $namespace.Stores
    $found = $false
    
    foreach ($store in $stores) {
        try {
            $inbox = $store.GetDefaultFolder(6)
            $items = $inbox.Items
            
            $emailIndex = ${emailIndex}
            if ($emailIndex -le $items.Count) {
                $item = $items.Item($emailIndex)
                
                foreach ($att in $item.Attachments) {
                    if ($att.FileName -eq "${attachmentName}") {
                        $att.SaveAsFile("${outputPath.replace(/\\/g, '\\\\')}")
                        $found = $true
                        break
                    }
                }
            }
            
            if ($found) { break }
        } catch {}
    }
    
    if ($found) {
        @{ success = $true; path = "${outputPath.replace(/\\/g, '\\\\')}" } | ConvertTo-Json -Compress
    } else {
        @{ success = $false; error = "Attachment not found" } | ConvertTo-Json -Compress
    }
    
} catch {
    @{ success = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
}
`;

    await fs.writeFile(scriptPath, powershellScript, 'utf8');

    const { stdout } = await execPromise(
      `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { maxBuffer: 1024 * 1024 * 5, timeout: 30000 }
    );

    await fs.unlink(scriptPath).catch(() => {});

    const result = JSON.parse(stdout.trim());
    
    if (!result.success) {
      return res.status(500).json(result);
    }

    // Read the downloaded file
    const fileBuffer = await fs.readFile(result.path);
    const fileExt = path.extname(attachmentName).toLowerCase();
    
    // Set content type
    let contentType = 'application/octet-stream';
    if (fileExt === '.pdf') contentType = 'application/pdf';
    else if (fileExt === '.doc') contentType = 'application/msword';
    else if (fileExt === '.docx') contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    // Send file
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${attachmentName}"`);
    res.send(fileBuffer);

    // Clean up
    await fs.unlink(result.path).catch(() => {});

  } catch (error) {
    console.error('❌ Error downloading attachment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to download attachment'
    });
  }
});

/**
 * POST /api/outlook/fetch-job
 * Fetch job description directly from Outlook emails using PowerShell
 * Checks all Outlook accounts/stores
 */
router.post('/fetch-job', async (req, res) => {
  try {
    console.log('📧 Fetching job descriptions from Outlook...');

    // Create a PowerShell script file for better execution
    const tempDir = path.join(__dirname, '../temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const scriptPath = path.join(tempDir, 'fetch-outlook.ps1');
    
    const powershellScript = `
Add-Type -AssemblyName Microsoft.Office.Interop.Outlook

try {
    # Get Outlook application
    $outlook = New-Object -ComObject Outlook.Application -ErrorAction Stop
    $namespace = $outlook.GetNamespace("MAPI")
    
    # Try to access inbox - check all accounts
    $stores = $namespace.Stores
    $allEmails = @()
    
    foreach ($store in $stores) {
        try {
            $inbox = $store.GetDefaultFolder(6)
            $items = $inbox.Items
            
            # Get recent emails from each account
            for ($i = 1; $i -le [Math]::Min(20, $items.Count); $i++) {
                $item = $items.Item($i)
                if ($item.Subject) {
                    $allEmails += @{
                        subject = $item.Subject
                        body = $item.Body
                        from = if ($item.SenderEmailAddress) { $item.SenderEmailAddress } else { $item.SenderName }
                        date = $item.ReceivedTime.ToString("yyyy-MM-dd HH:mm:ss")
                        account = $store.DisplayName
                        hasAttachment = $item.Attachments.Count -gt 0
                        attachmentCount = $item.Attachments.Count
                    }
                }
            }
        } catch {
            # Skip if can't access this store
        }
    }
    
    if ($allEmails.Count -eq 0) {
        @{
            success = $false
            error = "No emails found in any Outlook account"
            hint = "Please check if Outlook has finished syncing your emails"
        } | ConvertTo-Json -Compress
        exit
    }
    
    # Find job-related email
    $jobEmail = $null
    foreach ($email in $allEmails) {
        $subject = $email.subject.ToLower()
        if ($subject -match "job|position|hiring|vacancy|opening|role|jd|req|requisition|career") {
            $jobEmail = $email
            break
        }
    }
    
    # If no job email found, return list of recent emails
    if (-not $jobEmail) {
        @{
            success = $false
            error = "No job-related emails found"
            hint = "Found $($allEmails.Count) recent emails but none matched job keywords"
            recentEmails = $allEmails | Select-Object -First 10
        } | ConvertTo-Json -Depth 3 -Compress
        exit
    }
    
    # Success - found job email
    @{
        success = $true
        subject = $jobEmail.subject
        body = $jobEmail.body -replace '[^\\x00-\\x7F]', ''
        from = $jobEmail.from
        date = $jobEmail.date
        account = $jobEmail.account
        hasAttachment = $jobEmail.hasAttachment
    } | ConvertTo-Json -Depth 3 -Compress
    
} catch {
    @{
        success = $false
        error = "Outlook connection failed: " + $_.Exception.Message
        hint = "Please make sure Outlook is open and you are logged in"
    } | ConvertTo-Json -Compress
}
`;

    await fs.writeFile(scriptPath, powershellScript, 'utf8');

    // Execute PowerShell script
    const { stdout, stderr } = await execPromise(
      `powershell.exe -ExecutionPolicy Bypass -File "${scriptPath}"`,
      { 
        maxBuffer: 1024 * 1024 * 5,
        timeout: 30000 // 30 second timeout
      }
    );

    // Clean up script file
    try {
      await fs.unlink(scriptPath);
    } catch (e) {
      // Ignore cleanup errors
    }

    if (stderr && !stderr.includes('WARNING')) {
      console.error('PowerShell stderr:', stderr);
    }

    let result;
    try {
      const cleanOutput = stdout.trim();
      result = JSON.parse(cleanOutput);
    } catch (e) {
      console.error('Failed to parse PowerShell output:', stdout);
      return res.status(500).json({
        success: false,
        error: 'Failed to read Outlook data. Make sure Outlook is open and has finished syncing.'
      });
    }

    if (!result.success) {
      console.log('Outlook fetch failed:', result.error);
      if (result.hint) console.log('Hint:', result.hint);
      if (result.recentEmails) {
        console.log('Recent emails found:', result.recentEmails.map(e => e.subject).join(', '));
      }
      return res.status(404).json(result);
    }

    console.log(`✅ Found job email: ${result.subject}`);

    // Parse the email body to extract job details using AI
    const groqService = require('../dist/services/groqService').default;
    let jobDescription;

    try {
      jobDescription = await groqService.parseJobDescriptionFromEmail(result.body);
    } catch (error) {
      console.log('⚠️ AI parsing failed, using basic extraction');
      // Fallback to basic extraction
      jobDescription = {
        title: result.subject.replace(/^(re:|fwd?:|fw:)\s*/i, '').trim(),
        company: 'Company',
        description: result.body.substring(0, 1000),
        requirements: {
          skills: []
        }
      };
    }

    // Add metadata
    jobDescription.source = {
      type: 'outlook',
      email: result.from,
      subject: result.subject,
      receivedDate: result.date,
      account: result.account
    };

    res.json({
      success: true,
      job: jobDescription,
      message: `Imported from: ${result.subject}`,
      hasAttachment: result.hasAttachment
    });

  } catch (error) {
    console.error('❌ Error fetching from Outlook:', error);
    
    let errorMessage = 'Failed to connect to Outlook';
    if (error.message?.includes('timeout')) {
      errorMessage = 'Outlook took too long to respond. Please make sure Outlook has finished syncing.';
    } else if (error.message?.includes('command not found')) {
      errorMessage = 'PowerShell is not available on this system.';
    } else {
      errorMessage = 'Make sure Outlook is running and has finished syncing your emails.';
    }
    
    res.status(500).json({
      success: false,
      error: errorMessage
    });
  }
});

module.exports = router;
