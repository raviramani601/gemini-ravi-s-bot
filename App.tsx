
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Conversation, Message, MessageRole } from './types';
import { getChatStream, generateTitle } from './services/geminiService';
import { ChatMessage } from './components/ChatMessage';
import { SunIcon, MoonIcon, SendIcon, PlusIcon, MessageSquareIcon, MenuIcon, XIcon, BotIcon } from './components/Icons';

type Theme = 'light' | 'dark';

const App: React.FC = () => {
  const [theme, setTheme] = useState<Theme>('light');
  const [conversations, setConversations] = useState<Record<string, Conversation>>({});
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Theme management
  useEffect(() => {
    const storedTheme = localStorage.getItem('theme') as Theme | null;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = storedTheme || (prefersDark ? 'dark' : 'light');
    setTheme(initialTheme);
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove(theme === 'light' ? 'dark' : 'light');
    root.classList.add(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);
  
  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  // Load conversations from local storage on mount
  useEffect(() => {
    const savedConversations = localStorage.getItem('conversations');
    if (savedConversations) {
      setConversations(JSON.parse(savedConversations));
    }
  }, []);

  // Save conversations to local storage whenever they change
  useEffect(() => {
    if (Object.keys(conversations).length > 0) {
      localStorage.setItem('conversations', JSON.stringify(conversations));
    }
  }, [conversations]);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [conversations[activeConversationId || '']?.messages.length, isLoading]);
  
  const handleNewChat = () => {
    const newId = crypto.randomUUID();
    const newConversation: Conversation = {
      id: newId,
      title: 'New Chat',
      messages: [],
    };
    setConversations(prev => ({ ...prev, [newId]: newConversation }));
    setActiveConversationId(newId);
    setSidebarOpen(false);
  };
  
  const handleSendMessage = useCallback(async () => {
    if (isLoading || !userInput.trim()) return;

    const userMessage: Message = { role: MessageRole.USER, text: userInput.trim() };
    const currentInput = userInput.trim();
    setUserInput('');

    let currentId = activeConversationId;
    let isNewConversation = false;
    
    if (!currentId) {
        isNewConversation = true;
        currentId = crypto.randomUUID();
        setActiveConversationId(currentId);
    }

    const historyForAPI = (activeConversationId && conversations[activeConversationId])
        ? conversations[activeConversationId].messages
        : [];

    // Immediately update the UI with the user's message and a placeholder for the model's response.
    setConversations(prev => {
        const conversation = prev[currentId!] || { id: currentId!, title: 'New Chat', messages: [] };
        return {
            ...prev,
            [currentId!]: {
                ...conversation,
                messages: [...conversation.messages, userMessage, { role: MessageRole.MODEL, text: '' }],
            }
        };
    });

    setIsLoading(true);

    try {
        if (isNewConversation) {
            generateTitle(currentInput).then(newTitle => {
                setConversations(prev => {
                    if (!prev[currentId!]) return prev;
                    return {
                        ...prev,
                        [currentId!]: { ...prev[currentId!], title: newTitle },
                    };
                });
            });
        }

        const stream = await getChatStream(
            currentId,
            historyForAPI, // Pass the history before the user's new message
            userMessage.text
        );
      
        let fullResponse = '';
        for await (const chunk of stream) {
            const chunkText = chunk.text;
            fullResponse += chunkText;
            setConversations(prev => {
                const conv = prev[currentId!];
                if (!conv) return prev; // Safety check
                const currentMessages = [...conv.messages];
                currentMessages[currentMessages.length - 1] = { role: MessageRole.MODEL, text: fullResponse };
                return {
                    ...prev,
                    [currentId!]: { ...conv, messages: currentMessages },
                };
            });
        }
    } catch (error) {
        console.error("Error streaming response:", error);
        setConversations(prev => {
            const conv = prev[currentId!];
            if (!conv) return prev; // Safety check
            const currentMessages = [...conv.messages];
            const errorText = "Sorry, I encountered an error. This might be due to API rate limits or a network issue. Please try again later.";
            currentMessages[currentMessages.length - 1] = { role: MessageRole.MODEL, text: errorText };
            return {
                ...prev,
                [currentId!]: { ...conv, messages: currentMessages },
            };
        });
    } finally {
        setIsLoading(false);
    }
  }, [userInput, isLoading, activeConversationId, conversations]);

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const activeConversation = activeConversationId ? conversations[activeConversationId] : null;

  return (
    <div className="flex h-screen w-screen bg-light-bg text-light-text dark:bg-dark-bg dark:text-dark-text font-sans">
      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 z-30 w-64 transform bg-light-sidebar dark:bg-dark-sidebar transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-full flex-col p-2">
            <div className="flex items-center justify-between p-2">
                <h1 className="text-xl font-bold">Gemini Chat</h1>
                 <button onClick={() => setSidebarOpen(false)} className="md:hidden p-1 rounded-md hover:bg-light-hover dark:hover:bg-dark-hover">
                    <XIcon className="h-6 w-6" />
                </button>
            </div>
            <button onClick={handleNewChat} className="flex w-full items-center gap-2 rounded-md p-2 text-left text-sm font-medium hover:bg-light-hover dark:hover:bg-dark-hover">
                <PlusIcon className="h-5 w-5" />
                New Chat
            </button>
            <div className="mt-4 flex-grow overflow-y-auto">
                <p className="px-2 text-xs font-semibold text-light-secondary-text dark:text-dark-secondary-text">History</p>
                <div className="mt-2 space-y-1">
                {Object.values(conversations).sort((a, b) => (b.messages[0]?.text || '').localeCompare(a.messages[0]?.text || '')).map(convo => (
                    <button key={convo.id} onClick={() => {setActiveConversationId(convo.id); setSidebarOpen(false)}} className={`flex w-full items-center gap-2 rounded-md p-2 text-left text-sm truncate ${activeConversationId === convo.id ? 'bg-light-hover dark:bg-dark-hover' : ''} hover:bg-light-hover dark:hover:bg-dark-hover`}>
                        <MessageSquareIcon className="h-4 w-4 flex-shrink-0"/>
                        <span className="truncate">{convo.title}</span>
                    </button>
                ))}
                </div>
            </div>
            <div className="border-t border-light-border dark:border-dark-border p-2">
                <button onClick={toggleTheme} className="flex w-full items-center gap-2 rounded-md p-2 text-sm hover:bg-light-hover dark:hover:bg-dark-hover">
                    {theme === 'light' ? <MoonIcon className="h-5 w-5" /> : <SunIcon className="h-5 w-5" />}
                    <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                </button>
            </div>
        </div>
      </div>
      
      {/* Main Chat Area */}
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between p-2 md:hidden border-b border-light-border dark:border-dark-border">
            <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-md hover:bg-light-hover dark:hover:bg-dark-hover">
                <MenuIcon className="h-6 w-6" />
            </button>
            <h2 className="text-lg font-semibold truncate">{activeConversation?.title || 'Gemini Chat'}</h2>
            <div className="w-8"></div>
        </header>

        <div ref={chatContainerRef} className="flex-1 overflow-y-auto">
          {activeConversation && activeConversation.messages.length > 0 ? (
            <div>
              {activeConversation.messages.map((msg, index) => (
                <ChatMessage 
                    key={index} 
                    message={msg} 
                    isStreaming={isLoading && index === activeConversation.messages.length - 1} 
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center text-light-secondary-text dark:text-dark-secondary-text">
                <BotIcon className="h-16 w-16 mb-4" />
                <h2 className="text-2xl font-semibold text-light-text dark:text-dark-text">How can I help you today?</h2>
                <p>Start a new conversation by typing your message below.</p>
            </div>
          )}
        </div>

        {/* Message Input */}
        <div className="p-4 bg-light-bg dark:bg-dark-bg border-t border-light-border dark:border-dark-border">
          <div className="mx-auto max-w-3xl">
            <div className="relative flex items-center">
              <textarea
                value={userInput}
                onChange={e => setUserInput(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="Message Gemini..."
                rows={1}
                className="w-full resize-none rounded-2xl border border-light-border bg-light-card dark:border-dark-border dark:bg-dark-card p-3 pr-12 text-light-text dark:text-dark-text shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={handleSendMessage}
                disabled={isLoading || !userInput.trim()}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-light-secondary-text dark:text-dark-secondary-text hover:bg-light-hover dark:hover:bg-dark-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SendIcon className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
