import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISyllabusItem {
  itemId: string;
  title: string;
  topicId?: Types.ObjectId | null;
  weightage: number; // 1 to 5
  baseHours: number;
  completedHours: number;
}

export interface IMockExamLog {
  logId: string;
  title: string;
  date: Date;
  scorePercentage: number;
  notes?: string;
}

export interface IExam extends Document {
  userId: Types.ObjectId;
  title: string;
  description?: string;
  examDate: Date;
  dailyAvailableMinutes: number;
  targetScore: number;
  status: 'PLANNING' | 'ACTIVE' | 'COMPLETED';
  syllabus: ISyllabusItem[];
  mockLogs: IMockExamLog[];
  createdAt: Date;
  updatedAt: Date;
}

const SyllabusItemSchema = new Schema<ISyllabusItem>(
  {
    itemId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    weightage: { type: Number, min: 1, max: 5, default: 3 },
    baseHours: { type: Number, min: 0.5, max: 200, default: 4 },
    completedHours: { type: Number, min: 0, max: 200, default: 0 },
  },
  { _id: false }
);

const MockExamLogSchema = new Schema<IMockExamLog>(
  {
    logId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    date: { type: Date, default: Date.now },
    scorePercentage: { type: Number, min: 0, max: 100, required: true },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const ExamSchema = new Schema<IExam>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    examDate: { type: Date, required: true, index: true },
    dailyAvailableMinutes: { type: Number, min: 15, max: 720, default: 120 },
    targetScore: { type: Number, min: 1, max: 100, default: 85 },
    status: {
      type: String,
      enum: ['PLANNING', 'ACTIVE', 'COMPLETED'],
      default: 'ACTIVE',
      index: true,
    },
    syllabus: { type: [SyllabusItemSchema], default: [] },
    mockLogs: { type: [MockExamLogSchema], default: [] },
  },
  { timestamps: true }
);

ExamSchema.index({ userId: 1, examDate: 1 });

export const Exam = mongoose.model<IExam>('Exam', ExamSchema);
