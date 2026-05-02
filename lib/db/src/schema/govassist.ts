import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  pgEnum,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ticketStatusEnum = pgEnum("ticket_status", [
  "open",
  "in_progress",
  "escalated",
  "resolved",
  "closed",
]);

export const intentEnum = pgEnum("intent", [
  "status_check",
  "eligibility_check",
  "grievance",
  "complaint",
  "information_request",
  "unclear",
]);

export const inputMethodEnum = pgEnum("input_method", ["voice", "text"]);

export const conversationStatusEnum = pgEnum("conversation_status", [
  "active",
  "triaged",
  "resolved",
  "escalated",
]);

export const userTypeEnum = pgEnum("user_type", ["citizen", "operator"]);

export const liveChatStatusEnum = pgEnum("live_chat_status", [
  "pending",
  "active",
  "citizen_afk",
  "ended",
]);

export const departmentsTable = pgTable("departments", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  keywords: text("keywords").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const citizensTable = pgTable("citizens", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  aadhaarHash: text("aadhaar_hash").notNull().unique(),
  aadhaarLast4: text("aadhaar_last4").notNull(),
  preferredLanguage: text("preferred_language").notNull().default("en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const operatorsTable = pgTable("operators", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").notNull().default("operator"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessionsTable = pgTable("sessions", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  userType: userTypeEnum("user_type").notNull(),
  userId: integer("user_id").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const ticketsTable = pgTable("tickets", {
  id: serial("id").primaryKey(),
  citizenId: integer("citizen_id"),
  citizenQuery: text("citizen_query").notNull(),
  aiSummary: text("ai_summary").notNull(),
  intent: intentEnum("intent").notNull().default("unclear"),
  departmentCode: text("department_code").notNull().default("GENERAL"),
  departmentName: text("department_name").notNull().default("General"),
  status: ticketStatusEnum("status").notNull().default("open"),
  urgencyScore: integer("urgency_score").notNull().default(3),
  tags: text("tags").array().notNull().default([]),
  operatorNotes: text("operator_notes"),
  inputMethod: inputMethodEnum("input_method").notNull().default("text"),
  conversationId: integer("conversation_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const conversationsTable = pgTable("conversations", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().unique(),
  citizenId: integer("citizen_id"),
  language: text("language").notNull().default("en"),
  messages: jsonb("messages").notNull().default([]),
  status: conversationStatusEnum("status").notNull().default("active"),
  ticketId: integer("ticket_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const liveChatsTable = pgTable("live_chats", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull(),
  citizenId: integer("citizen_id").notNull(),
  operatorId: integer("operator_id").notNull(),
  status: liveChatStatusEnum("status").notNull().default("pending"),
  citizenLastSeenAt: timestamp("citizen_last_seen_at"),
  endedAt: timestamp("ended_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const liveChatMessagesTable = pgTable("live_chat_messages", {
  id: serial("id").primaryKey(),
  liveChatId: integer("live_chat_id").notNull(),
  senderType: text("sender_type").notNull(),
  senderId: integer("sender_id").notNull(),
  senderName: text("sender_name").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDepartmentSchema = createInsertSchema(departmentsTable).omit({ id: true, createdAt: true });
export const insertTicketSchema = createInsertSchema(ticketsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertConversationSchema = createInsertSchema(conversationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCitizenSchema = createInsertSchema(citizensTable).omit({ id: true, createdAt: true });
export const insertOperatorSchema = createInsertSchema(operatorsTable).omit({ id: true, createdAt: true });

export type Department = typeof departmentsTable.$inferSelect;
export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;
export type Ticket = typeof ticketsTable.$inferSelect;
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type Conversation = typeof conversationsTable.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Citizen = typeof citizensTable.$inferSelect;
export type Operator = typeof operatorsTable.$inferSelect;
export type Session = typeof sessionsTable.$inferSelect;
export type LiveChat = typeof liveChatsTable.$inferSelect;
export type LiveChatMessage = typeof liveChatMessagesTable.$inferSelect;

export interface ChatMessage {
  role: "ai" | "citizen";
  content: string;
  timestamp: string;
}
