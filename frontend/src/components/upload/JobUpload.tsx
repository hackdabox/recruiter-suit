import React, { useCallback, useState, useEffect } from 'react';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';
import { DocumentTextIcon, EnvelopeIcon } from '@heroicons/react/24/outline';
import { jobService } from '../../services/jobService';
import { useApp } from '../../contexts/AppContext';
import toast from 'react-hot-toast';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const JobUpload: React.FC = () => {
  const { currentJob, setCurrentJob, setLoading } = useApp();
  const [company, setCompany] = useState('');
  const [mode, setMode] = useState<'upload' | 'text' | 'outlook'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [jdText, setJdText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [outlookConnected, setOutlookConnected] = useState(false);
  const [outlookSyncing, setOutlookSyncing] = useState(false);
  const [showOutlookModal, setShowOutlookModal] = useState(false);
  const [outlookSyncPeriod, setOutlookSyncPeriod] = useState<'lastMonth' | 'all'>('lastMonth');
  const [showEmailList, setShowEmailList] = useState(false);
  const [jobEmails, setJobEmails] = useState<any[]>([]);
  const [fetchingEmails, setFetchingEmails] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    setSelectedFile(acceptedFiles[0]);
    toast.success(`Selected: ${acceptedFiles[0].name}`);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'text/plain': ['.txt']
    },
    maxFiles: 1
  });

  // Check Outlook connection status on component mount
  useEffect(() => {
    checkOutlookStatus();
    checkOutlookCallback();
  }, []);

  // Check Outlook status
  const checkOutlookStatus = async () => {
    try {
      const userId = 'default-user';
      const response = await axios.get(`${API_URL}/outlook/status`, {
        params: { userId }
      });

      if (response.data.authenticated) {
        setOutlookConnected(true);
      }
    } catch (error) {
      console.error('Error checking Outlook status:', error);
    }
  };

  // Handle Outlook callback after OAuth redirect
  const checkOutlookCallback = () => {
    const params = new URLSearchParams(window.location.search);
    const outlookConnected = params.get('outlook_connected');
    const outlookError = params.get('outlook_error');

    if (outlookConnected === 'true') {
      setOutlookConnected(true);
      toast.success('✅ Successfully connected to Outlook!');
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (outlookError) {
      toast.error(`❌ Outlook connection failed: ${outlookError}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  // Connect to Outlook
  const handleConnectOutlook = async () => {
    try {
      const userId = 'default-user';
      const response = await axios.get(`${API_URL}/outlook/auth/login`, {
        params: { userId }
      });

      if (response.data.authUrl) {
        // Redirect to Microsoft login
        window.location.href = response.data.authUrl;
      }
    } catch (error: any) {
      console.error('Error connecting to Outlook:', error);
      toast.error(error.response?.data?.error || 'Failed to connect to Outlook. Please try again.');
    }
  };

  // Handle Outlook sync
  const handleSyncOutlook = () => {
    if (!outlookConnected) {
      handleConnectOutlook();
      return;
    }
    setShowOutlookModal(true);
  };

  // Execute Outlook sync
  const executeSyncOutlook = async () => {
    try {
      setOutlookSyncing(true);
      setShowOutlookModal(false);

      const userId = 'default-user';
      const response = await axios.post(`${API_URL}/outlook/sync`, {
        userId,
        syncPeriod: outlookSyncPeriod
      });

      if (response.data.success) {
        const message = `✅ Outlook Sync Complete!\n\n` +
          `Resumes Synced: ${response.data.resumesProcessed}\n`;
        toast.success(message);
      }
    } catch (error: any) {
      console.error('Error syncing Outlook:', error);
      if (error.response?.status === 401) {
        setOutlookConnected(false);
        toast.error('❌ Session expired. Please reconnect to Outlook.');
      } else {
        toast.error(error.response?.data?.error || 'Failed to sync with Outlook. Please try again.');
      }
    } finally {
      setOutlookSyncing(false);
    }
  };

  // Disconnect Outlook
  const handleDisconnectOutlook = async () => {
    const confirmation = window.confirm(
      '🔌 Disconnect from Outlook?\n\n' +
      'This will log you out but won\'t delete any synced resumes.'
    );

    if (!confirmation) return;

    try {
      const userId = 'default-user';
      const response = await axios.delete(`${API_URL}/outlook/disconnect`, {
        data: { userId }
      });

      if (response.data.success) {
        setOutlookConnected(false);
        toast.success('✅ Successfully disconnected from Outlook!');
      }
    } catch (error: any) {
      console.error('Error disconnecting Outlook:', error);
      toast.error(`❌ Failed to disconnect: ${error.response?.data?.error || error.message}`);
    }
  };

  // Handle Outlook import - Fetch job descriptions from emails
  const handleOutlookImport = async () => {
    try {
      setFetchingEmails(true);
      toast.loading('Connecting to Outlook and fetching job descriptions...', { duration: 2000 });
      
      // Fetch emails with PDF/DOC attachments from Outlook using PowerShell COM automation
      const response = await axios.post(
        `${API_URL}/api/outlook/get-attachments`,
        {},
        { timeout: 30000 }
      );
      
      if (response.data.success && response.data.emails && response.data.emails.length > 0) {
        setJobEmails(response.data.emails);
        setShowEmailList(true);
        toast.success(`Found ${response.data.emails.length} email(s) with job descriptions!`);
      } else {
        toast.error('No job description emails found in Outlook. Please check your inbox.');
      }
      
    } catch (error: any) {
      console.error('Error fetching from Outlook:', error);
      if (error.response?.status === 401) {
        setOutlookConnected(false);
        toast.error('Session expired. Please reconnect to Outlook.');
      } else {
        toast.error('Failed to fetch emails from Outlook. Please try again.');
      }
    } finally {
      setFetchingEmails(false);
    }
  };

  const handleSelectAttachment = async (email: any, attachment: any) => {
    try {
      setProcessing(true);
      toast.loading(`Downloading ${attachment.name}...`);
      
      // Download the attachment
      const response = await axios.post(
        `${API_URL}/api/outlook/download-attachment`,
        {
          emailIndex: email.index,
          attachmentName: attachment.name
        },
        { responseType: 'blob' }
      );
      
      // Create a File object from the blob
      const file = new File([response.data], attachment.name, { 
        type: response.headers['content-type'] 
      });
      
      // Upload to job service using uploadJD
      const result = await jobService.uploadJD(file, email.from);
      setCurrentJob(result);
      setShowEmailList(false);
      toast.success(`✅ Job description loaded from ${attachment.name}!`);
      
    } catch (error: any) {
      console.error('Error downloading attachment:', error);
      toast.error('Failed to download attachment');
    } finally {
      setProcessing(false);
    }
  };

  const handleImport = async () => {
    try {
      setProcessing(true);
      if (mode === 'upload') {
        if (!selectedFile) {
          toast.error('Please select a file to import');
          return;
        }
        const response = await jobService.uploadJD(selectedFile, company);
        setCurrentJob(response.job);
        toast.success('Job description uploaded successfully!');
      } else if (mode === 'text') {
        if (!jdText.trim()) {
          toast.error('Please enter job description text');
          return;
        }
        const response = await jobService.importText(jdText, { fileName: 'manual-input.txt' });
        setCurrentJob(response.job);
        toast.success('Job description imported successfully!');
      }
    } catch (error) {
      toast.error('Failed to import job description');
      console.error(error);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      {!currentJob ? (
        <>
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Job Description</h2>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-4">
            <button
              className={`px-2 py-2 text-sm rounded-md border ${mode === 'upload' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
              onClick={() => setMode('upload')}
              type="button"
            >
              Upload PDF
            </button>
            <button
              className={`px-2 py-2 text-sm rounded-md border ${mode === 'text' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
              onClick={() => setMode('text')}
              type="button"
            >
              Write Text
            </button>
            <button
              className={`px-2 py-2 text-sm rounded-md border flex items-center justify-center gap-1 ${mode === 'outlook' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
              onClick={() => setMode('outlook')}
              type="button"
            >
              <EnvelopeIcon className="h-4 w-4" />
              <span>Outlook</span>
            </button>
          </div>

          {mode === 'upload' ? (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company Name
                </label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Enter company name"
                />
              </div>
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
                  ${isDragActive ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 hover:border-indigo-400'}`}
              >
                <input {...getInputProps()} />
                <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                {isDragActive ? (
                  <p className="text-indigo-600">Drop the file here...</p>
                ) : (
                  <>
                    <p className="text-gray-600">
                      Drag & drop a job description here, or click to select
                    </p>
                    <p className="text-sm text-gray-500 mt-2">
                      Supports PDF, DOC, DOCX, TXT
                    </p>
                    {selectedFile && (
                      <p className="text-sm text-gray-700 mt-3">Selected: <span className="font-medium">{selectedFile.name}</span></p>
                    )}
                  </>
                )}
              </div>
            </>
          ) : mode === 'text' ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Job Description Text</label>
              <textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={8}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Paste or write the job description here..."
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-300 rounded-lg p-4">
                <div className="flex items-center mb-3">
                  <EnvelopeIcon className="h-6 w-6 text-blue-600 mr-3" />
                  <h3 className="text-base font-bold text-blue-900">
                    Fetch Job Descriptions from Outlook
                  </h3>
                </div>
                
                <div className="text-sm text-gray-700 mb-3">
                  <p className="mb-2">
                    📧 <strong>Click the button</strong> to fetch job descriptions from your Outlook inbox
                  </p>
                  <p className="mb-2">
                    📋 <strong>Select from the list</strong> of emails with job description attachments
                  </p>
                  <p className="text-xs text-gray-600">
                    📄 <strong>Job description loads automatically</strong> from the selected email
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOutlookImport}
                disabled={fetchingEmails}
                className={`w-full flex items-center justify-center px-4 py-3 rounded-md text-white font-semibold shadow-md transition ${
                  fetchingEmails
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {fetchingEmails ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Fetching Emails...
                  </>
                ) : (
                  <>
                    <EnvelopeIcon className="h-5 w-5 mr-2" />
                    Fetch Job Descriptions from Outlook
                  </>
                )}
              </button>
            </div>
          )}

          {mode !== 'outlook' && (
            <button
              type="button"
              onClick={handleImport}
              disabled={processing || (mode === 'upload' ? !selectedFile : !jdText.trim())}
              className={`mt-4 w-full flex items-center justify-center px-4 py-2 rounded-md text-white font-medium shadow-sm
                ${processing || (mode === 'upload' ? !selectedFile : !jdText.trim())
                  ? 'bg-gray-300 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700'}`}
            >
              {processing ? 'Importing...' : 'Import Job Description'}
            </button>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold">Job Description</h2>
              <span className="text-sm text-gray-500">{currentJob.company}</span>
            </div>
            <button
              onClick={handleSyncOutlook}
              disabled={outlookSyncing}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm ${outlookConnected ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
              title={outlookConnected ? 'Sync resumes from Outlook' : 'Click to connect Outlook'}
            >
              <EnvelopeIcon className="h-4 w-4" />
              <span>{outlookSyncing ? 'Syncing...' : 'Sync Outlook'}</span>
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium text-gray-700">Title</p>
              <p className="text-gray-900">{currentJob.title}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">Description</p>
              <div className="mt-1 max-h-32 overflow-y-auto p-3 bg-gray-50 border border-gray-200 rounded">
                <p className="text-sm text-gray-700 whitespace-pre-line">{currentJob.description || 'No description available'}</p>
              </div>
            </div>
            {currentJob.requirements?.skills?.length ? (
              <div>
                <p className="text-sm font-medium text-gray-700">Top Skills</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {currentJob.requirements.skills.slice(0, 8).map((skill, i) => (
                    <span key={i} className="px-2 py-1 bg-indigo-100 text-indigo-700 text-xs rounded">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* Email List Modal - Select Job Description from Outlook */}
      {showEmailList && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-3xl max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Select Job Description Email</h3>
              <button
                onClick={() => setShowEmailList(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-sm text-gray-600 mb-4">
              Found {jobEmails.length} email(s) with job description attachments. Click on an attachment to load it.
            </p>

            <div className="space-y-3">
              {jobEmails.map((email, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900 mb-1">{email.subject}</h4>
                      <p className="text-sm text-gray-600">
                        From: {email.from} • {new Date(email.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-medium text-gray-700">Attachments:</p>
                    {email.attachments.map((attachment: any, attIndex: number) => (
                      <button
                        key={attIndex}
                        onClick={() => handleSelectAttachment(email, attachment)}
                        disabled={processing}
                        className="w-full flex items-center justify-between px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors disabled:opacity-50"
                      >
                        <div className="flex items-center">
                          <DocumentTextIcon className="h-5 w-5 text-blue-600 mr-2" />
                          <span className="text-sm font-medium text-blue-900">{attachment.name}</span>
                        </div>
                        <span className="text-xs text-gray-500">
                          {attachment.type.toUpperCase()} • {(attachment.size / 1024).toFixed(1)} KB
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {processing && (
              <div className="mt-4 flex items-center justify-center">
                <svg className="animate-spin h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="ml-2 text-sm text-gray-600">Loading job description...</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Outlook Sync Modal */}
      {showOutlookModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Sync Outlook Emails</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sync Period
                </label>
                <select
                  value={outlookSyncPeriod}
                  onChange={(e) => setOutlookSyncPeriod(e.target.value as 'lastMonth' | 'all')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="lastMonth">Last 30 days</option>
                  <option value="all">All emails</option>
                </select>
              </div>
              
              <p className="text-sm text-gray-600">
                This will scan your Outlook emails for resumes and import them.
              </p>

              <div className="flex space-x-3">
                <button
                  onClick={() => setShowOutlookModal(false)}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={executeSyncOutlook}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Start Sync
                </button>
              </div>

              {outlookConnected && (
                <div className="mt-4 pt-4 border-t border-gray-200 space-y-2">
                  <button
                    onClick={() => {
                      setShowOutlookModal(false);
                      handleDisconnectOutlook();
                    }}
                    className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                  >
                    🔌 Logout from Outlook
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobUpload;