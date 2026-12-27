import mongoose from "mongoose";
import Team, { generateInviteCode } from "../models/teamModel.js";
import TeamMember from "../models/teamMemberModel.js";
import User from "../models/userModel.js";
import Task from "../models/Task.js";
import Announcement from "../models/announcementModel.js";
import Meeting from "../models/meetingModel.js";

async function ensureTeamInviteCode(teamDoc) {
  if (!teamDoc || teamDoc.inviteCode) return teamDoc;
  const code = generateInviteCode();
  await Team.updateOne(
    {
      _id: teamDoc._id,
      $or: [
        { inviteCode: { $exists: false } },
        { inviteCode: null },
        { inviteCode: "" },
      ],
    },
    { $set: { inviteCode: code } },
  );
  const refreshed = await Team.findById(teamDoc._id).lean();
  return refreshed || { ...teamDoc, inviteCode: code };
}
export const createTeam = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({
        message: "Team name is required",
      });
    }

    const team = await Team.create({
      name,
      description,
      createdBy: req.user._id,
    });

    const teamMember = await TeamMember.create({
      teamId: team._id,
      userId: req.user._id,
      role: "owner",
    });

    res.status(201).json({
      message: "Team created successfully",
      team,
      teamMember,
    });
  } catch (error) {
    next(error);
  }
};

export const getTeams = async (req, res, next) => {
  try {
    const memberships = await TeamMember.find({
      userId: req.user._id,
    })
      .populate("teamId")
      .lean();

    const teams = await Promise.all(
      memberships.map(async (membership) => ({
        team: await ensureTeamInviteCode(membership.teamId),
        role: membership.role,
        membershipId: membership._id,
      })),
    );

    res.status(200).json({
      message: "Teams fetched successfully",
      teams,
    });
  } catch (error) {
    next(error);
  }
};

export const joinTeam = async (req, res, next) => {
  try {
    const rawCode = String(
      req.body?.inviteCode || req.body?.teamId || req.body?.code || "",
    ).trim();

    if (!rawCode) {
      return res.status(400).json({
        message: "Team ID is required",
      });
    }

    let team = await Team.findOne({ inviteCode: rawCode.toUpperCase() });
    if (!team && mongoose.Types.ObjectId.isValid(rawCode)) {
      team = await Team.findById(rawCode);
    }

    if (!team) {
      return res.status(404).json({
        message: "Team not found. Please check the Team ID.",
      });
    }

    if (!team.inviteCode) {
      team.inviteCode = generateInviteCode();
      await team.save();
    }

    const existingMembership = await TeamMember.findOne({
      teamId: team._id,
      userId: req.user._id,
    }).lean();

    if (existingMembership) {
      return res.status(400).json({
        message: "You are already a member of this team",
      });
    }

    const teamMember = await TeamMember.create({
      teamId: team._id,
      userId: req.user._id,
      role: "member",
    });

    return res.status(201).json({
      message: "Joined team successfully",
      team,
      teamMember,
    });
  } catch (error) {
    next(error);
  }
};

export const getTeamById = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    const userId = req.user._id;
    const membership = await TeamMember.findOne({
      teamId,
      userId,
    }).lean();

    if (!membership) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    const team = await ensureTeamInviteCode(await Team.findById(teamId).lean());
    if (!team) {
      return res.status(404).json({
        message: "no team found",
      });
    }

    res.status(200).json({
      team,
      role: membership.role,
    });
  } catch (error) {
    next(error);
  }
};

export const getTeamMember = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    const userId = req.user._id;
    const membership = await TeamMember.findOne({ teamId, userId }).lean();

    if (!membership) {
      return res.status(403).json({
        message: "you are not the member of this team",
      });
    }

    const members = await TeamMember.find({ teamId })
      .populate("userId", "name email")
      .lean();

    res.status(200).json({
      message: "Members fetched successfully",
      members,
    });
  } catch (error) {
    next(error);
  }
};

export const addTeamMember = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    const currentUserId = req.user._id;
    const { email, role = "member" } = req.body;

    if (!email || email.trim() === "") {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const allowedRoles = ["admin", "member", "viewer"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    const membership = await TeamMember.findOne({
      teamId,
      userId: currentUserId,
    }).lean();

    if (!membership) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    if (membership.role !== "owner" && membership.role !== "admin") {
      return res.status(403).json({
        message: "You do not have permission to add members",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found. User must sign up first.",
      });
    }

    const existingMember = await TeamMember.findOne({
      teamId,
      userId: user._id,
    }).lean();

    if (existingMember) {
      return res.status(400).json({
        message: "User is already a member of this team",
      });
    }

    const teamMember = await TeamMember.create({
      teamId,
      userId: user._id,
      role,
    });

    const populatedMember = await TeamMember.findById(teamMember._id).populate(
      "userId",
      "name email",
    );

    return res.status(201).json({
      message: "Member added successfully",
      member: populatedMember,
    });
  } catch (error) {
    next(error);
  }
};

export const removeTeamMember = async (req, res, next) => {
  try {
    const { teamId, memberId } = req.params;
    const currentUserId = req.user._id;

    const currentMembership = await TeamMember.findOne({
      teamId,
      userId: currentUserId,
    }).lean();

    if (!currentMembership) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    if (
      currentMembership.role !== "owner" &&
      currentMembership.role !== "admin"
    ) {
      return res.status(403).json({
        message: "You do not have permission to remove members",
      });
    }

    const memberToRemove = await TeamMember.findOne({
      teamId,
      userId: memberId,
    }).lean();

    if (!memberToRemove) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    if (memberToRemove.role === "owner") {
      return res.status(400).json({
        message: "Owner cannot be removed",
      });
    }

    if (String(currentUserId) === String(memberId)) {
      return res.status(400).json({
        message: "You cannot remove yourself",
      });
    }

    if (currentMembership.role === "admin" && memberToRemove.role === "admin") {
      return res.status(403).json({
        message: "Admin cannot remove another admin",
      });
    }

    await TeamMember.deleteOne({
      teamId,
      userId: memberId,
    });

    await Task.updateMany(
      {
        teamId,
        assignedTo: memberId,
      },
      {
        $set: {
          assignedTo: null,
        },
      },
    );

    return res.status(200).json({
      message: "Member removed successfully",
      memberId,
    });
  } catch (error) {
    next(error);
  }
};
export const changeMemberRole = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    const currentUserId = req.user._id;
    const memberId = req.params.memberId;
    const { role } = req.body;

    if (!role) {
      return res.status(400).json({
        message: "Role is required",
      });
    }

    if (role !== "viewer" && role !== "admin" && role !== "member") {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    const currentMembership = await TeamMember.findOne({
      teamId,
      userId: currentUserId,
    }).lean();

    if (!currentMembership) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    if (currentMembership.role !== "owner") {
      return res.status(403).json({
        message: "You do not have permission to change member roles",
      });
    }

    const memberToUpdate = await TeamMember.findOne({
      teamId,
      userId: memberId,
    });

    if (!memberToUpdate) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    if (memberToUpdate.role === "owner") {
      return res.status(400).json({
        message: "Owner role cannot be changed",
      });
    }

    memberToUpdate.role = role;
    await memberToUpdate.save();

    const populatedMember = await TeamMember.findById(
      memberToUpdate._id,
    ).populate("userId", "name email");

    return res.status(200).json({
      message: "Member role changed successfully",
      member: populatedMember,
    });
  } catch (error) {
    next(error);
  }
};

export const updateTeam = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    const { name, description } = req.body;
    const currentUserId = req.user._id;

    const currentMembership = await TeamMember.findOne({
      teamId,
      userId: currentUserId,
    }).lean();

    if (!currentMembership) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    if (
      currentMembership.role !== "owner" &&
      currentMembership.role !== "admin"
    ) {
      return res.status(403).json({
        message: "You do not have permission to update this team",
      });
    }

    const team = await Team.findById(teamId);

    if (!team) {
      return res.status(404).json({
        message: "Team not found",
      });
    }

    if (name !== undefined && name.trim() === "") {
      return res.status(400).json({
        message: "Team name cannot be empty",
      });
    }

    if (name !== undefined) {
      team.name = name.trim();
    }

    if (description !== undefined) {
      team.description = description.trim();
    }

    await team.save();

    return res.status(200).json({
      message: "Team updated successfully",
      team,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteTeam = async (req, res, next) => {
  try {
    const teamId = req.params.teamId;
    const currentUserId = req.user._id;

    const currentMembership = await TeamMember.findOne({
      teamId,
      userId: currentUserId,
    }).lean();
    if (!currentMembership) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    if (currentMembership.role !== "owner") {
      return res.status(403).json({
        message: "You do not have permission to delete this team",
      });
    }

    const team = await Team.findById(teamId);

    if (!team) {
      return res.status(404).json({
        message: "Team not found",
      });
    }

    await Task.deleteMany({ teamId });
    await TeamMember.deleteMany({ teamId });
    await Announcement.deleteMany({ teamId });
    await Meeting.deleteMany({ teamId });
    await Team.findByIdAndDelete(teamId);

    return res.status(200).json({
      message: "Team deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
