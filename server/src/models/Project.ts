import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProjectTask {
  taskId: string;
  title: string;
  completed: boolean;
  loggedMinutes: number;
}

export interface IProjectMilestone {
  milestoneId: string;
  title: string;
  dueDate?: Date | null;
  linkedTopicId?: Types.ObjectId | null;
  prUrl?: string;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  evidenceCredited: boolean;
  tasks: IProjectTask[];
}

export interface IProject extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  repoUrl?: string;
  status: 'PLANNING' | 'IN_PROGRESS' | 'COMPLETED';
  milestones: IProjectMilestone[];
  createdAt: Date;
  updatedAt: Date;
}

const ProjectTaskSchema = new Schema<IProjectTask>(
  {
    taskId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
    loggedMinutes: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const ProjectMilestoneSchema = new Schema<IProjectMilestone>(
  {
    milestoneId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    dueDate: { type: Date, default: null },
    linkedTopicId: { type: Schema.Types.ObjectId, ref: 'Topic', default: null },
    prUrl: { type: String, default: '' },
    status: { type: String, enum: ['TODO', 'IN_PROGRESS', 'DONE'], default: 'TODO' },
    evidenceCredited: { type: Boolean, default: false },
    tasks: { type: [ProjectTaskSchema], default: [] },
  },
  { _id: false }
);

const ProjectSchema = new Schema<IProject>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    repoUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PLANNING', 'IN_PROGRESS', 'COMPLETED'],
      default: 'IN_PROGRESS',
      index: true,
    },
    milestones: { type: [ProjectMilestoneSchema], default: [] },
  },
  { timestamps: true }
);

ProjectSchema.index({ userId: 1, updatedAt: -1 });

export const Project = mongoose.model<IProject>('Project', ProjectSchema);
