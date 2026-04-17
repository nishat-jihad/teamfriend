import { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  skills: string[];
  domain: string;
  onboarded: boolean;
  photoURL?: string;
  communities: string[];
}

export interface Poll {
  question: string;
  options: string[];
  votes: Record<string, number>; // optionIndex -> count
  voters?: Record<string, number>; // uid -> optionIndex
}

export interface Attachment {
  name: string;
  url: string;
  type: string;
}

export interface Message {
  id: string;
  chatId: string;
  text: string;
  authorUid: string;
  authorName: string;
  authorPhoto?: string;
  createdAt: Timestamp;
  mentions?: string[];
  poll?: Poll;
  attachments?: Attachment[];
  replyTo?: string; // ID of the message being replied to
}

export interface DiaryEntry {
  id: string;
  authorUid: string;
  title: string;
  subtitle?: string;
  description?: string;
  content: string;
  type: 'code' | 'text';
  language?: string;
  createdAt: Timestamp;
}

export interface Notification {
  id: string;
  userId: string;
  senderId: string;
  senderName: string;
  type: 'mention' | 'message';
  chatId: string;
  messageId: string;
  read: boolean;
  createdAt: Timestamp;
}
