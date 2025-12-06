import React, { useEffect, useState, useRef } from 'react';
import { Send, Bot, User, X } from 'lucide-react';
import { ChatMessage } from '../types';
import { createChatSession } from '../services/geminiService';
import { Chat, GenerateContentResponse } from "@google/genai";

interface CopilotProps {
  onClose: () => void;
}

const Copilot: React.FC<CopilotProps> = ({ onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: '1', role: 'model', text: "Hey! I'm your Toori Copilot. Need help with lyrics, rhymes, or music theory?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const chatSessionRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatSessionRef.current = createChatSession();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      if (chatSessionRef.current) {
        const result = await chatSessionRef.current.sendMessageStream({ message: input });
        
        let fullText = "";
        const botMsgId = (Date.now() + 1).toString();
        
        setMessages(prev => [...prev, { id: botMsgId, role: 'model', text: '' }]);

        for await (const chunk of result) {
            const c = chunk as GenerateContentResponse;
            const text = c.text || "";
            fullText += text;
            setMessages(prev => prev.map(m => m.id === botMsgId ? { ...m, text: fullText } : m));
        }
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'model', text: "Sorry, I encountered an error." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="copilot-drawer">
      <div className="copilot-header">
        <div style={{display:'flex', gap: 8, alignItems:'center'}}>
            <Bot size={18} color="#f97316" />
            <h3 style={{fontSize: 14, fontWeight: 'bold', margin:0}}>Copilot</h3>
        </div>
        <button onClick={onClose} style={{color:'#a1a1aa'}}><X size={18}/></button>
      </div>

      <div className="copilot-messages">
        {messages.map(msg => (
            <div key={msg.id} className={`message ${msg.role === 'user' ? 'user' : 'ai'}`}>
                <div className={`msg-avatar ${msg.role === 'user' ? 'user' : 'ai'}`}>
                    {msg.role === 'user' ? <User size={14} /> : <Bot size={14} />}
                </div>
                <div className="msg-bubble">
                    {msg.text}
                </div>
            </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="copilot-input">
        <input 
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            placeholder="Ask about rhymes..."
            className="chat-field"
        />
        <button 
            onClick={handleSend}
            disabled={isLoading}
            className="chat-send-btn"
        >
            <Send size={16} />
        </button>
      </div>
    </div>
  );
};

export default Copilot;