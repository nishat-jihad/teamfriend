import { GoogleGenAI } from "@google/genai";
import { Message, DiaryEntry } from "../types";

const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY! 
});

export async function deepSearch(query: string, messages: Message[], diaryEntries: DiaryEntry[]) {
  const context = `
    Messages: ${JSON.stringify(messages.map(m => ({ author: m.authorName, text: m.text, date: m.createdAt })))}
    Diary Entries: ${JSON.stringify(diaryEntries.map(e => ({ title: e.title, content: e.content, type: e.type, date: e.createdAt })))}
  `;

  const prompt = `
    You are TeamFriend Search AI. Given the following context of messages and diary entries from a startup team platform, 
    answer the user's query: "${query}".
    
    If you find relevant information, summarize it concisely and mention where it came from (e.g., "In a message from Nishat..." or "In a diary entry titled...").
    If the information is not found, say so politely.
    
    Context:
    ${context}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ parts: [{ text: prompt }] }],
    });

    return response.text || "No results found.";
  } catch (error) {
    console.error("Deep Search Error:", error);
    return "Error performing deep search. Please try again later.";
  }
}
