import User from "../models/user.model";
import { Role } from "../types/enum.types";
import { manageUsersQueryValidatorSchema } from "../validators/user.validator";
import AppError from "../utils/appError.utlis";
import { catchAsync } from "../utils/catchAsync.utlis";
import sendResponse from "../utils/SendResponse.utlis";

//get all users
export const getAllUsers= catchAsync(async(req,res)=>{
    const users= await User.find({});

    sendResponse(res,{
        message:"Users fetched successfully",
        data:users,
        statusCode:200
    });
})
//Get profile
export const getProfile= catchAsync(async(req,res)=>{
    const {_id}= req.user;
    const user= await User.findById(_id);
    if(!user)
    {
        throw new AppError("User not found", 404);
    }
    sendResponse(res,{
        message:"User profile fetched successfully",
        data:user,
        statusCode:200
    });
});
//* GET USER BY ID (ADMIN)
export const getById = catchAsync(async (req, res) => {
  const { id } = req.params;

  const user = await User.findById(id);

  if (!user) {
    throw new AppError("user not found", 404);
  }

  sendResponse(res, {
    message: "user fetched",
    data: user,
    statusCode: 200,
  });
});


//* LIST USERS FOR ROLE MANAGEMENT (SUPER ADMIN)
// Supports ?search= (name or email), ?role=, ?page= and ?limit=.
// Only safe fields are returned: no password, no phone number, no tokens.
export const getManagedUsers = catchAsync(async (req, res) => {
  // The validate() middleware already rejected bad input. We parse again here
  // to get the typed values and the default page/limit.
  const { search, role, page, limit } = manageUsersQueryValidatorSchema.shape.query.parse(req.query);

  const filter: Record<string, unknown> = {};
  if (role) {
    filter.role = role;
  }
  if (search) {
    // Escape special characters so the search text is treated as plain text, not a regex.
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { full_name: { $regex: safe, $options: "i" } },
      { email: { $regex: safe, $options: "i" } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("full_name email role createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: "Users fetched successfully",
    data: { users, total, page, pages: Math.max(1, Math.ceil(total / limit)) },
    statusCode: 200,
  });
});

//* CHANGE A USER'S ROLE (SUPER ADMIN)
// Allowed changes: CITIZEN -> ADMIN and ADMIN -> CITIZEN. Nothing else.
export const updateUserRole = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { role: newRole } = req.body as { role: Role };

  const target = await User.findById(id).select("full_name email role createdAt");
  if (!target) {
    throw new AppError("User not found", 404);
  }

  // A Super Admin cannot change their own role (prevents locking yourself out).
  if (target._id.toString() === req.user._id.toString()) {
    throw new AppError("You cannot change your own role", 403);
  }

  // Super Admin accounts can never be changed through the API.
  // This also guarantees that the LAST Super Admin can never be removed.
  if (target.role === Role.SUPER_ADMIN) {
    throw new AppError("The role of a Super Admin cannot be changed", 403);
  }

  if (target.role === newRole) {
    throw new AppError(`User already has the ${newRole} role`, 400);
  }

  // Update only if the role is still what we just read (guards against two
  // Super Admins changing the same user at the same moment).
  const result = await User.updateOne(
    { _id: target._id, role: target.role },
    { $set: { role: newRole } },
    { runValidators: true },
  );

  if (result.modifiedCount !== 1) {
    throw new AppError("The user was changed by someone else. Please refresh and try again.", 409);
  }

  const updated = await User.findById(target._id).select("full_name email role createdAt");

  sendResponse(res, {
    message: `Role updated to ${newRole}`,
    data: updated,
    statusCode: 200,
  });
});
