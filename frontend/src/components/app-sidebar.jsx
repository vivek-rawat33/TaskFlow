import { NavDocuments } from "@/components/nav-documents";
import { NavMain } from "@/components/nav-main";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { notify } from "./ui/toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useSubmitLock } from "@/hooks/use-submit-lock";

import { createTeam, getMyTeams } from "@/api/teamApi";
import { getTeamTasks } from "@/api/taskApi";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
} from "@/components/ui/sidebar";

import {
  LayoutDashboardIcon,
  CheckSquareIcon,
  UsersIcon,
  BellIcon,
  CalendarDaysIcon,
  // Settings2Icon,
  // CircleHelpIcon,
  // SearchIcon,
  // ClipboardListIcon,
  ClockIcon,
  CommandIcon,
  CirclePlusIcon,
  SettingsIcon,
} from "lucide-react";

import React from "react";

function normalizeTeam(item) {
  const team = item.team || item.teamId || item;
  const id = team?._id || team?.id || item?._id || item?.id || "";
  return {
    id: id ? String(id) : "",
    name: team?.name || item?.name || "Untitled Team",
    description: team?.description || item?.description || "",
    role: item?.role || team?.role || "",
  };
}

export const AppSidebar = React.memo(function AppSidebar({
  teams: controlledTeams,
  onTeamsChange,
  isCreateTeamOpen: controlledCreateOpen,
  onCreateTeamOpenChange,
  ...props
}) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem("user") || "null");
    setUser(storedUser);
  }, []);

  const data = {
    user: {
      name: user?.name || "",
      email: user?.email || "",
      avatar: user?.avatar || user?.email?.[0]?.toUpperCase() || "",
    },
    navSecondary: [],
  };
  const navigate = useNavigate();
  const { teamId } = useParams();

  const [internalTeams, setInternalTeams] = useState([]);
  const [overdueCount, setOverdueCount] = useState(0);
  const [internalCreateOpen, setInternalCreateOpen] = useState(false);

  const teams = controlledTeams ?? internalTeams;
  const setTeams = onTeamsChange ?? setInternalTeams;
  const isCreateTeamOpen = controlledCreateOpen ?? internalCreateOpen;
  const setIsCreateTeamOpen = onCreateTeamOpenChange ?? setInternalCreateOpen;

  const [teamForm, setTeamForm] = useState({
    name: "",
    description: "",
  });
  const { isPending: isCreatingTeam, runWithLock: runCreateTeam } =
    useSubmitLock();

  useEffect(() => {
    let isMounted = true;
    async function checkOverdue() {
      if (!teamId || teams.length === 0) {
        if (isMounted) setOverdueCount(0);
        return;
      }

      try {
        const res = await getTeamTasks(teamId);
        const tasks = res.tasks || [];

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let currentUserId = user?._id || user?.id || "";
        if (!currentUserId) {
          const token = localStorage.getItem("token");
          if (token) {
            try {
              const payload = JSON.parse(atob(token.split(".")[1]));
              currentUserId = payload._id || payload.id || payload.userId || "";
            } catch (e) {}
          }
        }

        const overdue = tasks.filter((t) => {
          const isDone =
            t.status === "completed" ||
            t.status === "Done" ||
            t.rawStatus === "completed";
          if (isDone || !t.dueDate) return false;

          if (currentUserId) {
            const assigneeId = String(
              t.assignedTo?._id || t.assignedTo || t.assignedToId || "",
            );
            if (assigneeId && assigneeId !== String(currentUserId)) {
              return false;
            }
          }

          const due = new Date(t.dueDate);
          due.setHours(0, 0, 0, 0);
          return due < today;
        });

        if (isMounted) {
          setOverdueCount(overdue.length);
        }
      } catch (error) {
        if (isMounted) {
          setOverdueCount(0);
        }
      }
    }

    checkOverdue();
    return () => {
      isMounted = false;
    };
  }, [teamId, teams.length, user]);

  useEffect(() => {
    if (controlledTeams !== undefined) return;

    async function fetchTeams() {
      try {
        const res = await getMyTeams();

        const rawTeams = res.teams || res.teamMembers || res || [];

        const formattedTeams = rawTeams
          .map(normalizeTeam)
          .filter((team) => team.id);

        setInternalTeams(formattedTeams);
      } catch (error) {
        notify.error("Failed to fetch teams");
      }
    }

    fetchTeams();
  }, [controlledTeams]);

  async function handleCreateTeam(e) {
    e.preventDefault();

    const name = teamForm.name.trim();

    if (!name) {
      notify.error("Team name is required");
      return;
    }

    await runCreateTeam(async () => {
      try {
        const createdTeam = await createTeam({
          name,
          description: teamForm.description.trim(),
        });

        const team = normalizeTeam(createdTeam.team || createdTeam);

        setTeamForm({
          name: "",
          description: "",
        });
        setTeams((prev) => [
          team,
          ...prev.filter((existing) => existing.id !== team.id),
        ]);

        setIsCreateTeamOpen(false);

        notify.success("Team created successfully");

        if (!team.id) {
          notify.error("Team created but team id missing");
          return;
        }

        navigate(`/dashboard/${team.id}`);
      } catch (error) {
        notify.error(error.response?.data?.message || "Failed to create team");
      }
    });
  }



  const hasSelectedTeam = Boolean(
    teamId && teams.some((t) => String(t.id) === String(teamId)),
  );

  const getTeamPath = (path = "") => {
    if (!teamId) return "/dashboard";
    return `/dashboard/${teamId}${path}`;
  };

  const documents = hasSelectedTeam
    ? [
        {
          name: "Deadlines",
          url: getTeamPath("/deadlines"),
          icon: <ClockIcon />,
          badgeCount: overdueCount,
        },
        {
          name: "Meetings",
          url: getTeamPath("/meetings"),
          icon: <CalendarDaysIcon />,
        },
      ]
    : [];

  const navMain = hasSelectedTeam
    ? [
        {
          title: "Dashboard",
          url: getTeamPath(),
          icon: <LayoutDashboardIcon />,
        },
        {
          title: "My Tasks",
          url: getTeamPath("/my-tasks"),
          icon: <CheckSquareIcon />,
        },
        {
          title: "Team Members",
          url: getTeamPath("/members"),
          icon: <UsersIcon />,
        },
        {
          title: "Announcements",
          url: getTeamPath("/announcements"),
          icon: <BellIcon />,
        },
        {
          title: "Settings",
          url: getTeamPath("/settings"),
          icon: <SettingsIcon />,
        },
      ]
    : [];
  return (
    <>
      <Sidebar collapsible="offcanvas" {...props}>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className="data-[slot=sidebar-menu-button]:p-1.5!"
              >
                <Link to={teamId ? `/dashboard/${teamId}` : "/dashboard"}>
                  <CommandIcon className="size-5!" />
                  <span className="text-base font-semibold">TaskFlow.</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          {/* Create Team Button */}
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Create Team"
                    onClick={() => setIsCreateTeamOpen(true)}
                    className="group relative min-w-8 overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 hover:shadow-md active:translate-y-0 active:shadow-sm dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:border-white/20 dark:hover:bg-white/15"
                  >
                    <CirclePlusIcon className="relative z-10 text-slate-500 transition-colors duration-300 group-hover:text-slate-900 dark:text-slate-300 dark:group-hover:text-white" />
                    <span className="relative z-10">Create Team</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Teams List */}
          {teams.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel>Your Teams</SidebarGroupLabel>

              <SidebarGroupContent>
                <SidebarMenu>
                  {teams.map((team) => {
                    if (!team.id) return null;

                    const isActive = String(team.id) === String(teamId);

                    return (
                      <SidebarMenuItem key={team.id}>
                        <SidebarMenuButton
                          type="button"
                          onClick={() => navigate(`/dashboard/${team.id}`)}
                          isActive={isActive}
                          tooltip={team.name}
                        >
                          <span className="truncate">{team.name}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          <NavMain items={navMain} />
          <NavDocuments items={documents} />
          <NavSecondary items={data.navSecondary} className="mt-auto" />
        </SidebarContent>

        <SidebarFooter>
          <NavUser user={data.user} />
        </SidebarFooter>
      </Sidebar>

      <Dialog
        open={isCreateTeamOpen}
        onOpenChange={(open) => {
          if (isCreatingTeam) return;
          setIsCreateTeamOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create team</DialogTitle>
            <DialogDescription>
              Create a new workspace for tasks, members, and deadlines.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTeam} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="teamName">Team name</Label>
              <Input
                id="teamName"
                placeholder="Frontend Team"
                value={teamForm.name}
                disabled={isCreatingTeam}
                onChange={(e) =>
                  setTeamForm((prev) => ({
                    ...prev,
                    name: e.target.value,
                  }))
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="teamDescription">Description</Label>
              <textarea
                id="teamDescription"
                placeholder="Team for product development and task tracking"
                value={teamForm.description}
                disabled={isCreatingTeam}
                onChange={(e) =>
                  setTeamForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isCreatingTeam}
                onClick={() => setIsCreateTeamOpen(false)}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={isCreatingTeam}>
                {isCreatingTeam ? "Creating..." : "Create Team"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
});
