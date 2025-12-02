import React, { useState } from 'react';
import { ContextData } from '../types';

interface ContextSetupProps {
  onStart: (data: ContextData) => void;
  isConnecting: boolean;
}

const ContextSetup: React.FC<ContextSetupProps> = ({ onStart, isConnecting }) => {
  const [jobDescription, setJobDescription] = useState('');
  const [resume, setResume] = useState('');
  const [notes, setNotes] = useState('');

  const handleStart = () => {
    onStart({ jobDescription, resume, notes });
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-gray-850 rounded-xl shadow-2xl border border-gray-750">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Inflow AI <span className="text-primary-500">Copilot</span></h1>
        <p className="text-gray-400">Configure your context to prime the real-time assistant.</p>
      </div>

      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">Job Description</label>
          <textarea
            className="w-full h-32 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none transition-all"
            placeholder="Paste the job description here..."
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">Your Resume / Experience</label>
          <textarea
            className="w-full h-32 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none transition-all"
            placeholder="Paste your resume summary or key highlights here..."
            value={resume}
            onChange={(e) => setResume(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">Key Notes / Talking Points</label>
          <textarea
            className="w-full h-24 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none resize-none transition-all"
            placeholder="Any specific points you want to ensure you mention..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <button
          onClick={handleStart}
          disabled={isConnecting}
          className={`w-full py-4 px-6 rounded-lg font-bold text-white shadow-lg transform transition-all 
            ${isConnecting 
              ? 'bg-gray-600 cursor-not-allowed' 
              : 'bg-gradient-to-r from-primary-600 to-primary-500 hover:from-primary-500 hover:to-primary-400 hover:scale-[1.01]'
            }`}
        >
          {isConnecting ? 'Initializing Neural Link...' : 'Launch Assistant'}
        </button>
      </div>
    </div>
  );
};

export default ContextSetup;