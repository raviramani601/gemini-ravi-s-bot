
import { GoogleGenAI, Chat, Content } from "@google/genai";
import { Message, MessageRole } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const chatSessions = new Map<string, Chat>();

// FIX: Updated function to accept an optional history parameter to initialize new chat sessions.
function getChatSession(sessionId: string, history?: Content[]): Chat {
  if (!chatSessions.has(sessionId)) {
    const chat = ai.chats.create({
      model: 'gemini-2.5-flash',
      history,
      config: {
        systemInstruction: 'You are a helpful and professional AI assistant. Format your responses using markdown.',
      },
    });
    chatSessions.set(sessionId, chat);
  }
  return chatSessions.get(sessionId)!;
}

export async function getChatStream(
  sessionId: string,
  history: Message[],
  newMessage: string
) {
  // The Gemini API expects a specific format for history.
  // We need to map our Message[] to their Content[] format.
  const geminiHistory: Content[] = history.map(msg => ({
    role: msg.role === MessageRole.USER ? 'user' : 'model',
    parts: [{ text: msg.text }]
  }));

  // FIX: The private property `chat.history` cannot be accessed. 
  // Instead, pass the history when creating a new chat session to correctly restore conversation context.
  const chat = getChatSession(sessionId, geminiHistory);

  const result = await chat.sendMessageStream({ message: newMessage });
  return result;
}

export async function generateTitle(prompt: string): Promise<string> {
    try {
        const result = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Generate a very short, concise title (max 4 words) for this user prompt: "${prompt}"`,
        });
        return result.text.replace(/"/g, '').trim();
    } catch (error) {
        console.error("Title generation failed:", error);
        return "New Chat";
    }
}
