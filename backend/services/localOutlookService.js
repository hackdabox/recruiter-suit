/**
 * Local Outlook Service - Access Outlook emails directly from local Outlook application
 * No OAuth required - uses Windows COM automation to access locally installed Outlook
 */

const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const execPromise = promisify(exec);

class LocalOutlookService {
  constructor() {
    this.tempDir = path.join(__dirname, '../../temp/outlook-attachments');
    
    // Create temp directory if it doesn't exist
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }
  }

  /**
   * Check if Outlook is installed and accessible on Windows
   */
  async isOutlookAvailable() {
    try {
      const { stdout } = await execPromise('powershell -Command "Get-Process outlook -ErrorAction SilentlyContinue"');
      return stdout.trim().length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Search for job description emails and download PDF attachments
   * Uses PowerShell to interact with local Outlook via COM
   */
  async searchJobDescriptions() {
    try {
      console.log('🔍 Searching local Outlook for job description emails...');

      // PowerShell script to access Outlook COM object and search emails
      const powershellScript = `
        $outlook = New-Object -ComObject Outlook.Application
        $namespace = $outlook.GetNamespace("MAPI")
        $inbox = $namespace.GetDefaultFolder(6) # 6 = Inbox
        
        # Search for job-related emails
        $filter = "@SQL=\\"urn:schemas:httpmail:subject\\" LIKE '%job%' OR \\"urn:schemas:httpmail:subject\\" LIKE '%position%' OR \\"urn:schemas:httpmail:subject\\" LIKE '%hiring%'"
        $items = $inbox.Items.Restrict($filter)
        $items.Sort("[ReceivedTime]", $true) # Sort by newest first
        
        $results = @()
        $count = 0
        
        foreach ($item in $items) {
          if ($count -ge 20) { break } # Limit to 20 most recent
          
          if ($item.Attachments.Count -gt 0) {
            foreach ($attachment in $item.Attachments) {
              $ext = [System.IO.Path]::GetExtension($attachment.FileName).ToLower()
              
              # Only get PDF, DOC, DOCX files
              if ($ext -eq '.pdf' -or $ext -eq '.doc' -or $ext -eq '.docx') {
                $savePath = "${process.env.TEMP}\\outlook_attachment_" + [guid]::NewGuid() + $ext
                $attachment.SaveAsFile($savePath)
                
                $results += [PSCustomObject]@{
                  FileName = $attachment.FileName
                  FilePath = $savePath
                  Subject = $item.Subject
                  From = $item.SenderEmailAddress
                  ReceivedDate = $item.ReceivedTime.ToString("yyyy-MM-dd HH:mm:ss")
                  Body = $item.Body.Substring(0, [Math]::Min(500, $item.Body.Length))
                }
                
                $count++
                if ($count -ge 10) { break } # Limit to 10 attachments
              }
            }
          }
        }
        
        $results | ConvertTo-Json -Depth 3
      `;

      // Execute PowerShell script
      const scriptPath = path.join(this.tempDir, 'search-outlook.ps1');
      fs.writeFileSync(scriptPath, powershellScript);

      const { stdout, stderr } = await execPromise(
        `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`,
        { maxBuffer: 1024 * 1024 * 10 } // 10MB buffer
      );

      if (stderr && !stderr.includes('WARNING')) {
        console.error('PowerShell error:', stderr);
      }

      // Parse results
      let results = [];
      if (stdout.trim()) {
        try {
          const parsed = JSON.parse(stdout);
          results = Array.isArray(parsed) ? parsed : [parsed];
        } catch (e) {
          console.error('Failed to parse PowerShell output:', e);
        }
      }

      console.log(`✅ Found ${results.length} job description attachments`);
      
      // Clean up script
      fs.unlinkSync(scriptPath);

      return results;

    } catch (error) {
      console.error('❌ Error searching Outlook:', error);
      throw new Error('Failed to access local Outlook. Make sure Outlook is installed and running.');
    }
  }

  /**
   * Get the most recent job description file
   */
  async getLatestJobDescription() {
    const attachments = await this.searchJobDescriptions();
    
    if (attachments.length === 0) {
      throw new Error('No job description attachments found in Outlook emails');
    }

    return attachments[0]; // Return the most recent one
  }

  /**
   * Clean up temporary files
   */
  cleanupTempFiles(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (error) {
      console.error('Failed to cleanup temp file:', error);
    }
  }
}

module.exports = new LocalOutlookService();
