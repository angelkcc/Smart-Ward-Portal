import Comment from "../models/comment.model";
import Project from "../models/project.model";
import { ProjectStatus } from "../types/project.types";
import AppError from "../utils/appError.utlis";
import { catchAsync } from "../utils/catchAsync.utlis";
import { isStaff } from "../utils/role.utlis";
import sendResponse from "../utils/SendResponse.utlis";
import { getCommentsValidatorSchema } from "../validators/comment.validator";

// Citizens can add NEW comments only while a project is in one of these statuses.
// (Reading, editing and deleting still work for every published project.)
const COMMENTABLE_STATUSES = [ProjectStatus.ONGOING];

// Only these author fields are ever sent to the browser.
const AUTHOR_FIELDS = "full_name";

// Finds a PUBLISHED project or throws 404.
const findPublishedProject = async (projectId: string) => {
    const project = await Project.findOne({ _id: projectId, published: true }).select("status");
    if (!project) {
        throw new AppError("Project not found", 404);
    }
    return project;
};

//* GET COMMENTS OF A PROJECT (PUBLIC, newest first)
export const getProjectComments = catchAsync(async (req, res) => {
    const { projectId } = req.params as { projectId: string };
    const { page, limit } = getCommentsValidatorSchema.shape.query.parse(req.query);

    await findPublishedProject(projectId);

    const [comments, total] = await Promise.all([
        Comment.find({ project: projectId })
            .populate("author", AUTHOR_FIELDS)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit),
        Comment.countDocuments({ project: projectId }),
    ]);

    sendResponse(res, {
        message: "Comments fetched successfully",
        data: { comments, total, page, pages: Math.max(1, Math.ceil(total / limit)) },
        statusCode: 200,
    });
});

//* ADD A COMMENT (any logged-in user)
export const createComment = catchAsync(async (req, res) => {
    const { projectId } = req.params as { projectId: string };
    const { content } = req.body as { content: string };

    const project = await findPublishedProject(projectId);
    if (!COMMENTABLE_STATUSES.includes(project.status)) {
        throw new AppError("Comments are open only for ongoing projects", 400);
    }

    const comment = await Comment.create({
        project: project._id,
        author: req.user._id, // from the verified login, NEVER from the request body
        content,
    });
    await comment.populate("author", AUTHOR_FIELDS);

    sendResponse(res, {
        message: "Comment added successfully",
        data: comment,
        statusCode: 201,
    });
});

//* EDIT A COMMENT (only the person who wrote it)
export const updateComment = catchAsync(async (req, res) => {
    const { projectId, commentId } = req.params as { projectId: string; commentId: string };
    const { content } = req.body as { content: string };

    const comment = await Comment.findOne({ _id: commentId, project: projectId });
    if (!comment) {
        throw new AppError("Comment not found", 404);
    }

    // Even admins cannot edit somebody else's words. They can only delete (moderate).
    if (comment.author.toString() !== req.user._id.toString()) {
        throw new AppError("You can edit only your own comments", 403);
    }

    comment.content = content;
    comment.is_edited = true;
    await comment.save();
    await comment.populate("author", AUTHOR_FIELDS);

    sendResponse(res, {
        message: "Comment updated successfully",
        data: comment,
        statusCode: 200,
    });
});

//* DELETE A COMMENT (the author, or an Admin / Super Admin as moderation)
export const deleteComment = catchAsync(async (req, res) => {
    const { projectId, commentId } = req.params as { projectId: string; commentId: string };

    const comment = await Comment.findOne({ _id: commentId, project: projectId });
    if (!comment) {
        throw new AppError("Comment not found", 404);
    }

    const isOwner = comment.author.toString() === req.user._id.toString();
    if (!isOwner && !isStaff(req.user.role)) {
        throw new AppError("You can delete only your own comments", 403);
    }

    await comment.deleteOne();

    sendResponse(res, {
        message: "Comment deleted successfully",
        data: null,
        statusCode: 200,
    });
});
