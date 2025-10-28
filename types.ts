
export enum MessageRole {
  USER = 'USER',
  MODEL = 'MODEL',
}

export interface Message {
  role: MessageRole;
  text: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
}
