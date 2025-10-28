
import React, { useState } from 'react';
import { Message, MessageRole } from '../types';
import { BotIcon, UserIcon, CopyIcon, CheckIcon } from './Icons';
// Users will need to install these packages:
// npm install react-markdown remark-gfm react-syntax-highlighter
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
}

const CodeBlock = ({ node, inline, className, children, ...props }: any) => {
  const match = /language-(\w+)/.exec(className || '');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const code = String(children).replace(/\n$/, '');
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return !inline && match ? (
    <div className="relative my-4 rounded-md bg-[#2d2d2d]">
      <div className="flex items-center justify-between px-4 py-2 text-xs text-gray-300">
        <span>{match[1]}</span>
        <button onClick={handleCopy} className="flex items-center gap-1">
          {copied ? <CheckIcon className="h-4 w-4 text-green-400" /> : <CopyIcon className="h-4 w-4" />}
          {copied ? 'Copied!' : 'Copy code'}
        </button>
      </div>
      <SyntaxHighlighter
        style={oneDark}
        language={match[1]}
        PreTag="div"
        {...props}
      >
        {String(children).replace(/\n$/, '')}
      </SyntaxHighlighter>
    </div>
  ) : (
    <code className={className} {...props}>
      {children}
    </code>
  );
};


export const ChatMessage: React.FC<ChatMessageProps> = ({ message, isStreaming }) => {
  const { role, text } = message;
  const isUser = role === MessageRole.USER;

  return (
    <div className={`flex items-start gap-4 p-4 md:p-6 ${isUser ? '' : 'bg-light-card dark:bg-dark-card'}`}>
      <div className={`flex h-8 w-8 items-center justify-center rounded-full ${isUser ? 'bg-blue-500' : 'bg-green-500'} text-white flex-shrink-0`}>
        {isUser ? <UserIcon className="h-5 w-5" /> : <BotIcon className="h-5 w-5" />}
      </div>
      <div className="w-full overflow-hidden">
        <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none text-light-text dark:text-dark-text">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              code: CodeBlock,
            }}
          >
            {text}
          </ReactMarkdown>
          {isStreaming && <span className="inline-block h-4 w-1 animate-pulse bg-slate-500" />}
        </div>
      </div>
    </div>
  );
};
