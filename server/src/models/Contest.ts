import mongoose, { Document, Schema, Types } from 'mongoose';

export type ContestPlatform = 'LEETCODE' | 'CODEFORCES' | 'ATCODER' | 'HACKERRANK' | 'OTHER';

export interface IUpsolveProblem {
  problemId: string;
  title: string;
  problemUrl?: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  topicId?: Types.ObjectId | null;
  status: 'PENDING' | 'UPSOLVED';
  mistakeId?: Types.ObjectId | null;
  resolutionNotes?: string;
  resolvedAt?: Date;
}

export interface IContest extends Document {
  userId: Types.ObjectId;
  platform: ContestPlatform;
  contestName: string;
  contestDate: Date;
  rank?: number;
  ratingBefore: number;
  ratingAfter: number;
  problemsAttempted: number;
  problemsSolved: number;
  notes?: string;
  upsolveProblems: IUpsolveProblem[];
  createdAt: Date;
  updatedAt: Date;
}

const UpsolveProblemSchema = new Schema<IUpsolveProblem>(
  {
    problemId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    problemUrl: { type: String, default: '' },
    difficulty: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], default: 'MEDIUM' },
    topicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    status: { type: String, enum: ['PENDING', 'UPSOLVED'], default: 'PENDING' },
    mistakeId: { type: Schema.Types.ObjectId, ref: 'Mistake', default: null },
    resolutionNotes: { type: String, default: '' },
    resolvedAt: { type: Date },
  },
  { _id: false }
);

const ContestSchema = new Schema<IContest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    platform: {
      type: String,
      enum: ['LEETCODE', 'CODEFORCES', 'ATCODER', 'HACKERRANK', 'OTHER'],
      required: true,
    },
    contestName: { type: String, required: true, trim: true },
    contestDate: { type: Date, required: true, index: true },
    rank: { type: Number, min: 1 },
    ratingBefore: { type: Number, default: 1500 },
    ratingAfter: { type: Number, default: 1500 },
    problemsAttempted: { type: Number, min: 0, default: 0 },
    problemsSolved: { type: Number, min: 0, default: 0 },
    notes: { type: String, default: '' },
    upsolveProblems: { type: [UpsolveProblemSchema], default: [] },
  },
  { timestamps: true }
);

ContestSchema.index({ userId: 1, contestDate: -1 });

export const Contest = mongoose.model<IContest>('Contest', ContestSchema);
