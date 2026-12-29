import mongoose, { Document } from "mongoose";

export interface IComment extends Document {
    project: mongoose.Types.ObjectId;
    author: mongoose.Types.ObjectId;
    content: string;
    is_edited: boolean;
}

// Comments live in their OWN collection (not inside the project document) because
// a project can collect an unlimited number of comments and we want to page,
// edit and delete them one by one.
const commentSchema = new mongoose.Schema<IComment>(
    {
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "project", // the Project model is registered with the name "project"
            required: [true, "Project is required"],
            index: true,
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Comment author is required"],
        },
        content: {
            type: String,
            required: [true, "Comment cannot be empty"],
            trim: true,
            minlength: [1, "Comment cannot be empty"],
            maxlength: [1000, "Comment cannot be longer than 1000 characters"],
        },
        is_edited: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

// Fast "newest comments of one project" queries.
commentSchema.index({ project: 1, createdAt: -1 });

const Comment = mongoose.model<IComment>("Comment", commentSchema);
export default Comment;
