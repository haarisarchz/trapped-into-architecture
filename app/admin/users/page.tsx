"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import PaginationControls from "@/components/PaginationControls";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { calculateProfileCompletion, getBadgeDetails } from "@/utils/profileCompletion";
import {
  Search,
  Download,
  Mail,
  Phone,
  GraduationCap,
  Briefcase,
  Calendar,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Copy,
  Check,
  Eye,
  RefreshCw,
  X,
  Users,
  ShieldCheck,
  UserCheck,
  PhoneCall,
  MessageCircle,
  Trash2,
  AlertTriangle,
  Settings,
  Award,
} from "lucide-react";

// Map raw DB role values to clean display labels
function displayRole(role: string): string {
  if (!role) return "User";
  const r = role.toLowerCase().replace(/[\s_]+/g, "");
  if (r === "ceo") return "CEO";
  if (r === "superadmin") return "Super Admin";
  if (r === "jobadmin") return "Job Admin";
  if (r === "admin") return "Job Admin"; // Fallback if legacy admin exists
  return "User";
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function getProfessionBadge(prof?: string | null) {
  if (!prof) return { label: "Not Set", bg: "bg-gray-100 text-gray-700 border-gray-200" };
  const p = prof.toLowerCase();
  if (p.includes("practising")) return { label: prof, bg: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  if (p.includes("academician")) return { label: prof, bg: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  if (p.includes("undergraduate") || p.includes("student")) return { label: prof, bg: "bg-sky-50 text-sky-700 border-sky-200" };
  if (p.includes("postgraduate")) return { label: prof, bg: "bg-purple-50 text-purple-700 border-purple-200" };
  if (p.includes("scholar") || p.includes("research")) return { label: prof, bg: "bg-amber-50 text-amber-700 border-amber-200" };
  return { label: prof, bg: "bg-gray-100 text-gray-700 border-gray-200" };
}

function getWhatsAppUrl(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^0-9]/g, "");
  if (!digits || digits.length < 10) return null;
  const num = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${num}`;
}

// ---- Confirmation Modal ----
function ConfirmRoleModal({
  userName,
  oldRole,
  newRole,
  onConfirm,
  onCancel,
}: {
  userName: string;
  oldRole: string;
  newRole: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
        <h2 className="text-xl font-bold mb-3">Change User Role?</h2>
        <p className="text-gray-600 mb-2">
          You are about to change{" "}
          <span className="font-semibold text-black">{userName}</span>&apos;s role from{" "}
          <span className="font-semibold text-black">{displayRole(oldRole)}</span> to{" "}
          <span className="font-semibold text-black">{displayRole(newRole)}</span>.
        </p>
        <p className="text-gray-500 text-sm mb-8">
          This will change the administrative access and permissions available to this account.
        </p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium text-sm transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-xl bg-black text-white font-medium hover:bg-gray-800 text-sm transition shadow-sm"
          >
            Confirm Change
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Locked Role Cell ----
function LockedRoleField({
  userObj,
  isSelf,
  isCEO,
  onSave,
}: {
  userObj: any;
  isSelf: boolean;
  isCEO: boolean;
  onSave: (uid: string, newRole: string) => Promise<boolean>;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [selectedRole, setSelectedRole] = useState(userObj.role || "User");
  const [saving, setSaving] = useState(false);
  const [pendingRole, setPendingRole] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState(userObj.role || "User");

  useEffect(() => {
    setCurrentRole(userObj.role || "User");
    setSelectedRole(userObj.role || "User");
  }, [userObj.role]);

  const handleEditClick = () => {
    setSelectedRole(currentRole);
    setIsEditing(true);
  };

  const handleSaveClick = () => {
    if (selectedRole === currentRole) {
      setIsEditing(false);
      return;
    }
    setPendingRole(selectedRole);
  };

  const handleConfirm = async () => {
    if (!pendingRole) return;
    setSaving(true);
    const success = await onSave(userObj.id, pendingRole);
    setSaving(false);
    if (success) {
      setCurrentRole(pendingRole);
    }
    setPendingRole(null);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setPendingRole(null);
    setIsEditing(false);
    setSelectedRole(currentRole);
  };

  const roleLabel = displayRole(currentRole);
  const isSuper = roleLabel === "CEO" || roleLabel === "Super Admin";
  const isJobAdmin = roleLabel === "Job Admin";

  return (
    <>
      {pendingRole && (
        <ConfirmRoleModal
          userName={userObj.display_name || userObj.full_name || userObj.username || "User"}
          oldRole={currentRole}
          newRole={pendingRole}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}

      {isEditing ? (
        <div className="flex items-center gap-2">
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-black font-medium"
            disabled={saving}
          >
            <option value="User">User</option>
            <option value="Job_Admin">Job Admin</option>
            <option value="Super_Admin">Super Admin</option>
            <option value="CEO">CEO</option>
          </select>
          <button
            onClick={handleSaveClick}
            disabled={saving}
            className="bg-black text-white text-xs px-3 py-1.5 rounded-lg font-medium disabled:opacity-50 hover:bg-gray-800 transition"
          >
            {saving ? "..." : "Save"}
          </button>
          <button
            onClick={handleCancel}
            disabled={saving}
            className="text-gray-500 hover:text-black text-xs px-1 font-medium"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${
              isSuper
                ? "bg-purple-50 text-purple-700 border-purple-200"
                : isJobAdmin
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : "bg-gray-100 text-gray-700 border-gray-200"
            }`}
          >
            {roleLabel}
          </span>
          {isCEO && !isSelf && (
            <button
              onClick={handleEditClick}
              title="Change User Role"
              className="text-blue-600 hover:text-blue-800 text-xs font-medium underline underline-offset-2 ml-1"
            >
              Edit
            </button>
          )}
          {isSelf && (
            <span className="text-[11px] font-semibold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">You</span>
          )}
        </div>
      )}
    </>
  );
}

// ---- User Full Details Modal ----
function UserDetailModal({
  user,
  onClose,
  onCopy,
  copiedField,
  canDelete,
  onDeleteUser,
}: {
  user: any;
  onClose: () => void;
  onCopy: (val: string, id: string) => void;
  copiedField: string | null;
  canDelete?: boolean;
  onDeleteUser?: (u: any) => void;
}) {
  if (!user) return null;

  const profBadge = getProfessionBadge(user.profession);
  const waUrl = getWhatsAppUrl(user.phone);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-gray-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-gray-100 flex items-start justify-between bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-black text-white font-bold text-xl flex items-center justify-center shadow-md">
              {(user.full_name || user.display_name || user.username || "U").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-gray-900">
                  {user.full_name || user.display_name || user.username || "User"}
                </h2>
                {user.verified ? (
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    <CheckCircle2 size={12} /> Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200 font-medium">
                    Unverified
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500 mt-0.5">
                @{user.username || "—"} • Role: <strong className="text-gray-800">{displayRole(user.role)}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-black p-2 rounded-xl hover:bg-gray-100 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
          {/* Identity & Display */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Identity Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-gray-50/80 p-4 rounded-2xl border border-gray-100">
              <div>
                <span className="text-xs text-gray-500 block">Full Name</span>
                <span className="font-semibold text-gray-900">{user.full_name || "—"}</span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">Display Name</span>
                <span className="font-semibold text-gray-900">{user.display_name || "—"}</span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">Username</span>
                <span className="font-mono text-gray-900">@{user.username || "—"}</span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">User Level</span>
                {(() => {
                  const comp = user._liveComp || calculateProfileCompletion(user, user._educations || [], user._experiences || []);
                  const tier = (comp.badgeTier || user.badge_tier || "bronze").toLowerCase();
                  const badge = getBadgeDetails(tier as any, Boolean(user.is_vip));
                  return (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border mt-1 ${badge.bg} ${badge.color} ${badge.border}`}>
                      <span>{badge.icon}</span>
                      <span>{badge.title}</span>
                      <span className="text-[10px] opacity-75">({comp.percentage}%)</span>
                    </span>
                  );
                })()}
              </div>
              <div>
                <span className="text-xs text-gray-500 block">User UUID</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs text-gray-600 truncate max-w-[180px]">{user.id}</span>
                  <button
                    onClick={() => onCopy(user.id, "modal_id")}
                    className="text-gray-400 hover:text-black transition"
                    title="Copy UUID"
                  >
                    {copiedField === "modal_id" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Details */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Contact Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-gray-50/80 p-4 rounded-2xl border border-gray-100">
              <div>
                <span className="text-xs text-gray-500 block">Email Address</span>
                {user.email ? (
                  <div className="flex items-center gap-2 mt-0.5">
                    <a
                      href={`mailto:${user.email}`}
                      className="font-medium text-blue-600 hover:underline break-all"
                    >
                      {user.email}
                    </a>
                    <button
                      onClick={() => onCopy(user.email, "modal_email")}
                      className="text-gray-400 hover:text-black flex-shrink-0"
                      title="Copy Email"
                    >
                      {copiedField === "modal_email" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </div>
              <div>
                <span className="text-xs text-gray-500 block">Phone Number</span>
                {user.phone ? (
                  <div className="flex items-center gap-2 mt-0.5">
                    <a
                      href={`tel:${user.phone}`}
                      className="font-medium text-blue-600 hover:underline font-mono"
                    >
                      {user.phone}
                    </a>
                    <button
                      onClick={() => onCopy(user.phone, "modal_phone")}
                      className="text-gray-400 hover:text-black flex-shrink-0"
                      title="Copy Phone"
                    >
                      {copiedField === "modal_phone" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-600 hover:text-emerald-700 ml-1"
                        title="Chat on WhatsApp"
                      >
                        <MessageCircle size={16} />
                      </a>
                    )}
                  </div>
                ) : (
                  <span className="text-gray-400">—</span>
                )}
              </div>
            </div>
          </div>

          {/* Professional & Education */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Professional & Education</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-gray-50/80 p-4 rounded-2xl border border-gray-100">
              <div>
                <span className="text-xs text-gray-500 block mb-1">Profession</span>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${profBadge.bg}`}>
                  {profBadge.label}
                </span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block mb-1">Educational Qualification</span>
                <span className="font-semibold text-gray-900">{user.education || "Not added"}</span>
              </div>
            </div>
          </div>

          {/* Personal & Bio */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Personal & Bio</h3>
            <div className="bg-gray-50/80 p-4 rounded-2xl border border-gray-100 space-y-3">
              <div>
                <span className="text-xs text-gray-500 block">Date of Birth (DOB)</span>
                <span className="font-medium text-gray-900">{formatDate(user.dob)}</span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block mb-1">Bio / About</span>
                <p className="text-gray-700 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-xl border border-gray-200">
                  {user.bio || "No bio added yet."}
                </p>
              </div>
            </div>
          </div>

          {/* Metadata */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">System & Metadata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50/80 p-4 rounded-2xl border border-gray-100">
              <div>
                <span className="text-xs text-gray-500 block">Joined Date</span>
                <span className="font-semibold text-gray-900">{formatDate(user.created_at)}</span>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">Verification Status</span>
                <span className="font-semibold text-gray-900">{user.verified ? "Verified Account" : "Unverified"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
          {user.username ? (
            <a
              href={`/profile/${encodeURIComponent(user.username)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 hover:text-black px-4 py-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-100 transition shadow-sm"
            >
              <ExternalLink size={14} /> Open Public Profile
            </a>
          ) : (
            <div />
          )}
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-black text-white text-xs font-semibold hover:bg-gray-800 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- User Row Settings Dropdown Menu ----
function UserSettingsActionMenu({
  user,
  onView,
  onDelete,
  canDelete,
}: {
  user: any;
  onView: () => void;
  onDelete: () => void;
  canDelete: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const updatePosition = () => {
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect();
        setMenuStyle({
          position: "fixed",
          top: rect.bottom + 6,
          right: window.innerWidth - rect.right,
          zIndex: 9999,
        });
      }
    };

    updatePosition();
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen]);

  const menu = (
    <div
      ref={menuRef}
      style={menuStyle}
      onClick={(e) => e.stopPropagation()}
      className="bg-white rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.15)] border border-gray-100 py-1.5 w-44 overflow-hidden animate-in fade-in zoom-in-95 duration-100 flex flex-col gap-0.5 text-xs font-semibold"
    >
      <button
        onClick={() => {
          setIsOpen(false);
          onView();
        }}
        className="w-full text-left px-3.5 py-2 hover:bg-gray-50 flex items-center gap-2 text-gray-700 hover:text-black transition cursor-pointer"
      >
        <Eye size={14} className="text-gray-500" />
        <span>View Details</span>
      </button>

      {user?.phone && (!user?.email_verified || !user?.phone_verified) && (
        <button
          onClick={() => {
            setIsOpen(false);
            const digits = String(user.phone || "").replace(/\D/g, "");
            const fullPhone = digits.length === 10 ? `91${digits}` : digits;
            const firstName = (user.full_name || "Architect").split(" ")[0];
            const pct = user._liveComp?.percentage ?? user.completion_percentage ?? 0;
            const tierLabel = String(user.badge_tier || "bronze").replace(/^./, (c) => c.toUpperCase());
            const missing: string[] = [];
            if (!user.email_verified) missing.push("Email");
            if (!user.phone_verified) missing.push("Phone");
            const verifPart = missing.length > 0 ? ` and verifying your ${missing.join(" & ")}` : "";
            const msg = `Hi ${firstName}! 👋\n\nThank you for registering and becoming a member of Trapped Into Architecture (Ti2A)! 🎉\n\nYour profile is currently ${pct}% complete (${tierLabel} Tier). Completing your profile${verifPart} unlocks Silver, Gold, Platinum & Diamond perks — including:\n• Smart Apply & Auto-Mail for architectural roles\n• Claiming an existing studio or creating your own company listing\n• Posting jobs & showcasing studio projects\n\nComplete your profile here to enjoy all perks:\n👉 https://trappedintoarchitecture.com/profile\n\nWarm regards,\nTi2A Team`;
            window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`, "_blank");
          }}
          className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 flex items-center gap-2 text-emerald-700 hover:text-emerald-900 transition cursor-pointer"
        >
          <span>💬</span>
          <span>WA Profile Nudge</span>
        </button>
      )}

      {canDelete && (
        <>
          <div className="h-px bg-gray-100 my-0.5" />
          <button
            onClick={() => {
              setIsOpen(false);
              onDelete();
            }}
            className="w-full text-left px-3.5 py-2 hover:bg-red-50 flex items-center gap-2 text-red-600 transition cursor-pointer"
          >
            <Trash2 size={14} className="text-red-500" />
            <span>Remove User</span>
          </button>
        </>
      )}
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 transition cursor-pointer shadow-xs border border-gray-200/60"
        title="Settings / Actions"
      >
        <Settings size={13} className="text-gray-600" />
        <span>Settings</span>
      </button>
      {isOpen && typeof document !== "undefined" && createPortal(menu, document.body)}
    </>
  );
}

// ---- Main Page Component ----
export default function AdminUsersPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [loggedUser, setLoggedUser] = useState<any>(null);
  const [isCEO, setIsCEO] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [professionFilter, setProfessionFilter] = useState("all");
  const [sortOption, setSortOption] = useState("recent");
  const [colSortField, setColSortField] = useState<string>("");
  const [colSortOrder, setColSortOrder] = useState<"asc" | "desc">("asc");

  const handleColSort = (field: string) => {
    if (colSortField === field) {
      setColSortOrder(colSortOrder === "asc" ? "desc" : "asc");
    } else {
      setColSortField(field);
      setColSortOrder("asc");
    }
  };

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  // Sub-tabs State ("all" | "levels" | "verifications")
  const [activeTab, setActiveTab] = useState<"all" | "levels" | "verifications">("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "verifications" || tabParam === "levels" || tabParam === "all") {
      setActiveTab(tabParam);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("tab") !== activeTab) {
      url.searchParams.set("tab", activeTab);
      window.history.replaceState({}, "", url.toString());
    }
  }, [activeTab]);

  // Tab 3: Email & Phone Verifications State
  const [pendingPhoneVerifications, setPendingPhoneVerifications] = useState<any[]>([]);
  const [verifyingUserId, setVerifyingUserId] = useState<string | null>(null);
  const [sendingEmailUserId, setSendingEmailUserId] = useState<string | null>(null);
  const [verifChannelFilter, setVerifChannelFilter] = useState<"phone" | "email">("phone");
  const [verifSearch, setVerifSearch] = useState("");

  // Tab 2: Levels & Verification Filters and Pagination
  const [levelsSearch, setLevelsSearch] = useState("");
  const [levelsTierFilter, setLevelsTierFilter] = useState("all");
  const [selectedTierCards, setSelectedTierCards] = useState<string[]>([]);
  const [verificationFilter, setVerificationFilter] = useState("all");
  const [levelsPage, setLevelsPage] = useState(1);
  const [levelsPerPage, setLevelsPerPage] = useState(25);

  const userTabs = ["all", "levels", "verifications"] as const;
  const swipeHandlers = useSwipeTabs({
    tabs: userTabs,
    activeTab,
    onChangeTab: (tab) => setActiveTab(tab),
  });

  const toggleTierCard = (key: string) => {
    if (activeTab === "verifications") {
      setActiveTab("levels");
    }
    setCurrentPage(1);
    setLevelsPage(1);
    setLevelsTierFilter("all");
    setLevelFilter("all");
    setSelectedTierCards((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  // Mark user email verified (one-way lock: verified emails cannot be unverified)
  const handleToggleUserVerified = async (userId: string, currentVal: boolean) => {
    if (currentVal) return;
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ verified: true, email_verified: true })
        .eq("id", userId);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, verified: true, email_verified: true } : u))
      );
      fetch("/api/profile/sync-tier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      }).catch(() => {});
      setSaveMsg("User email marked as Verified.");
      setTimeout(() => setSaveMsg(""), 4000);
    } catch (err: any) {
      alert("Failed to update verification: " + err.message);
    }
  };

  const handleAdminMarkPhoneVerified = async (u: any) => {
    setVerifyingUserId(u.id);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const updatePayload: any = { phone_verified: true };
      if (u.phone && String(u.phone).trim()) {
        updatePayload.phone = String(u.phone).trim();
      }
      const { data: directUpdated } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", u.id)
        .select("id, phone_verified")
        .maybeSingle();

      const res = await fetch("/api/auth/phone-verification", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "admin-verify",
          userId: u.id,
          phone: u.phone,
          skipProfileUpdate: Boolean(directUpdated?.phone_verified),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to verify phone");

      setSaveMsg(`Phone verified for ${u.full_name || u.username || "user"}.`);
      setTimeout(() => setSaveMsg(""), 4000);
      await fetchData();
    } catch (err: any) {
      alert(err.message || "Error verifying phone");
    } finally {
      setVerifyingUserId(null);
    }
  };

  const handleAdminSendPhoneVerifyLink = async (u: any) => {
    setVerifyingUserId(u.id);
    try {
      let verifyUrl = u.verifyUrl;
      if (!verifyUrl) {
        const res = await fetch("/api/auth/phone-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "request",
            userId: u.id,
            phone: u.phone,
            fullName: u.full_name || u.username,
            username: u.username,
            email: u.email,
            isAdminRequest: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to generate link");
        verifyUrl = data.verifyUrl;
      }

      const digits = (u.phone || "").replace(/\D/g, "");
      const waPhone = digits.length === 10 ? `91${digits}` : digits;
      const msg = `Hi ${u.full_name || u.username || "there"}! Click this 1-click link to verify your WhatsApp number on Trapped Into Architecture (+5% profile score):\n\n${verifyUrl}`;
      window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, "_blank");
      await fetchData();
    } catch (err: any) {
      alert(err.message || "Could not open WhatsApp verification link");
    } finally {
      setVerifyingUserId(null);
    }
  };

  const handleAdminSendEmailVerifyLink = async (u: any) => {
    if (!u.email) return;
    setSendingEmailUserId(u.id);
    try {
      const res = await fetch("/api/auth/send-verification-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: u.id,
          email: u.email,
          fullName: u.full_name || u.display_name || u.username,
          isResend: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send verification email");
      setSaveMsg(`Verification link & code sent to ${u.email}.`);
      setTimeout(() => setSaveMsg(""), 4000);
    } catch (err: any) {
      alert(err.message || "Error sending verification email");
    } finally {
      setSendingEmailUserId(null);
    }
  };

  // Toggle VIP status for Diamond members
  const handleToggleUserVip = async (userId: string, currentVal: boolean) => {
    const newVal = !currentVal;
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ is_vip: newVal })
        .eq("id", userId);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, is_vip: newVal } : u))
      );
      setSaveMsg(newVal ? "⭐ VIP status granted to user." : "VIP status removed.");
      setTimeout(() => setSaveMsg(""), 4000);
    } catch (err: any) {
      alert("Failed to toggle VIP: " + err.message);
    }
  };

  // Specific Stats for Tab 2
  const diamondCount = useMemo(() => {
    return users.filter((u) => {
      const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
      return (comp.badgeTier || u.badge_tier) === "diamond";
    }).length;
  }, [users]);

  const coaCount = useMemo(() => {
    return users.filter((u) => !!u.coa_number && u.coa_number.trim().length > 0).length;
  }, [users]);

  // Tab 2 Filtered Users
  const filteredLevelsUsers = useMemo(() => {
    let result = [...users];

    if (levelsSearch.trim()) {
      const q = levelsSearch.toLowerCase().trim();
      result = result.filter((u) =>
        (u.full_name && u.full_name.toLowerCase().includes(q)) ||
        (u.display_name && u.display_name.toLowerCase().includes(q)) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.coa_number && u.coa_number.toLowerCase().includes(q))
      );
    }

    if (selectedTierCards.length > 0) {
      result = result.filter((u) => {
        const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
        const tier = (comp.badgeTier || u.badge_tier || "bronze").toLowerCase();
        const matchesTier = selectedTierCards.includes(tier);
        const matchesVip = selectedTierCards.includes("vip") && Boolean(u.is_vip);
        return matchesTier || matchesVip;
      });
    } else if (levelsTierFilter !== "all") {
      result = result.filter((u) => {
        const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
        const tier = (comp.badgeTier || u.badge_tier || "bronze").toLowerCase();
        if (levelsTierFilter === "vip") return Boolean(u.is_vip);
        return tier === levelsTierFilter;
      });
    }

    if (verificationFilter === "verified") {
      result = result.filter((u) => Boolean(u.verified));
    } else if (verificationFilter === "unverified") {
      result = result.filter((u) => !u.verified);
    } else if (verificationFilter === "phone") {
      result = result.filter((u) => Boolean(u.phone && u.phone.trim().length > 0));
    } else if (verificationFilter === "coa") {
      result = result.filter((u) => Boolean(u.coa_number && u.coa_number.trim().length > 0));
    } else if (verificationFilter === "vip") {
      result = result.filter((u) => Boolean(u.is_vip));
    }

    return result;
  }, [users, levelsSearch, levelsTierFilter, selectedTierCards, verificationFilter]);

  const totalLevelsPages = Math.ceil(filteredLevelsUsers.length / levelsPerPage);
  const currentLevelsUsers = useMemo(() => {
    const start = (levelsPage - 1) * levelsPerPage;
    return filteredLevelsUsers.slice(start, start + levelsPerPage);
  }, [filteredLevelsUsers, levelsPage, levelsPerPage]);

  // User Deletion State
  const [userToDelete, setUserToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteUser = (user: any) => {
    if (!user) return;
    if (user.id === loggedUser?.id) {
      alert("You cannot remove your own account.");
      return;
    }
    setUserToDelete(user);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete || isDeleting) return;
    setIsDeleting(true);
    const userId = userToDelete.id;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;

      const res = await fetch("/api/admin/users/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          userId,
          adminId: loggedUser?.id,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not delete user from database.");
      }

      // Update local list state only after confirmed DB deletion
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      if (selectedUser?.id === userId) {
        setSelectedUser(null);
      }
      setSaveMsg(`User "${userToDelete.full_name || userToDelete.username || userToDelete.email || "User"}" was permanently removed.`);
      setTimeout(() => setSaveMsg(""), 5000);
      setUserToDelete(null);
    } catch (err: any) {
      console.error("Error removing user:", err);
      alert("Failed to remove user: " + (err.message || "Unknown error"));
    } finally {
      setIsDeleting(false);
    }
  };

  // Detail Modal
  const [selectedUser, setSelectedUser] = useState<any | null>(null);

  useEffect(() => {
    checkAccess();
  }, []);

  const checkAccess = async () => {
    try {
      const stored = JSON.parse(localStorage.getItem("currentUser") || "null");
      if (!stored) {
        router.push("/admin");
        return;
      }

      const lookupField = stored.username ? "username" : "email";
      const lookupValue = stored.username || stored.email;

      if (!lookupValue) {
        router.push("/admin");
        return;
      }

      const storedRoleNorm = (stored.role || "").toLowerCase().replace(/[\s_]+/g, "");
      const hasCachedAdminRole = ["ceo", "superadmin"].includes(storedRoleNorm);
      if (hasCachedAdminRole) {
        fetchData();
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq(lookupField, lookupValue)
        .single();

      if (!profile) {
        router.push("/admin");
        return;
      }

      const roleNorm = (profile.role || "").toLowerCase().replace(/[\s_]+/g, "");
      if (!["ceo", "superadmin"].includes(roleNorm)) {
        router.push("/admin");
        return;
      }

      setLoggedUser(profile);
      setIsCEO(roleNorm === "ceo");
      if (!hasCachedAdminRole) {
        fetchData();
      }
    } catch (err) {
      console.error("checkAccess error:", err);
      router.push("/admin");
    }
  };

  const fetchData = async () => {
    setLoading(true);
    fetch("/api/auth/phone-verification")
      .then((r) => r.json())
      .then((res) => setPendingPhoneVerifications(res?.pending || []))
      .catch(() => setPendingPhoneVerifications([]));

    const [profilesRes, eduRes, expRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("profile_educations").select("id, user_id"),
      supabase.from("profile_experiences").select("id, user_id"),
    ]);

    if (profilesRes.error) {
      console.error("Error fetching profiles:", profilesRes.error);
    }

    const eduMap = new Map<string, any[]>();
    (eduRes.data || []).forEach((e: any) => {
      if (!e.user_id) return;
      if (!eduMap.has(e.user_id)) eduMap.set(e.user_id, []);
      eduMap.get(e.user_id)!.push(e);
    });

    const expMap = new Map<string, any[]>();
    (expRes.data || []).forEach((e: any) => {
      if (!e.user_id) return;
      if (!expMap.has(e.user_id)) expMap.set(e.user_id, []);
      expMap.get(e.user_id)!.push(e);
    });

    if (profilesRes.data) {
      const enriched = profilesRes.data.map((u: any) => {
        const edus = eduMap.get(u.id) || [];
        const exps = expMap.get(u.id) || [];
        const comp = calculateProfileCompletion(u, edus, exps);
        return {
          ...u,
          badge_tier: comp.badgeTier,
          _educations: edus,
          _experiences: exps,
          _liveComp: comp,
        };
      });
      setUsers(enriched);
    }
    setLoading(false);
  };

  const handleCopy = (text: string, fieldId: string) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.warn("Copy failed:", err);
    }
  };

  // Server-side guarded role save
  const handleSaveRole = async (userId: string, newRole: string): Promise<boolean> => {
    if (!loggedUser) return false;

    // Re-verify caller is still CEO on server before writing
    const { data: freshProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", loggedUser.id)
      .single();

    const callerRole = (freshProfile?.role || "").toLowerCase().replace(/[\s_]+/g, "");
    if (callerRole !== "ceo") {
      alert("Only CEO can change roles.");
      return false;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", userId);

    if (error) {
      alert("Failed to update role: " + error.message);
      return false;
    }

    // Update local list state
    const targetUser = users.find((u) => u.id === userId);
    const oldRole = targetUser?.role || "User";

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );

    // Send role change notification email
    try {
      const notifyRes = await fetch("/api/admin/notify-role-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          oldRole,
          newRole,
        }),
      });
      const notifyJson = await notifyRes.json();
      if (notifyJson?.message) {
        setSaveMsg(notifyJson.message);
      } else {
        setSaveMsg(`Role updated to ${displayRole(newRole)} successfully.`);
      }
    } catch (e) {
      console.warn("Failed to send role notification:", e);
      setSaveMsg(`Role updated to ${displayRole(newRole)} successfully.`);
    }

    setTimeout(() => setSaveMsg(""), 5000);
    return true;
  };

  // Filtered & Sorted Users
  const filteredUsers = useMemo(() => {
    let result = [...users];

    // Search query across all text fields
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((u) => {
        return (
          (u.full_name && u.full_name.toLowerCase().includes(q)) ||
          (u.display_name && u.display_name.toLowerCase().includes(q)) ||
          (u.username && u.username.toLowerCase().includes(q)) ||
          (u.email && u.email.toLowerCase().includes(q)) ||
          (u.phone && u.phone.toLowerCase().includes(q)) ||
          (u.profession && u.profession.toLowerCase().includes(q)) ||
          (u.education && u.education.toLowerCase().includes(q)) ||
          (u.role && u.role.toLowerCase().includes(q)) ||
          (u.id && u.id.toLowerCase().includes(q))
        );
      });
    }

    // Role filter
    if (roleFilter !== "all") {
      result = result.filter((u) => {
        const norm = (u.role || "user").toLowerCase().replace(/[\s_]+/g, "");
        if (roleFilter === "ceo") return norm === "ceo";
        if (roleFilter === "superadmin") return norm === "superadmin";
        if (roleFilter === "jobadmin") return norm === "jobadmin" || norm === "admin";
        if (roleFilter === "user") return norm === "user" || norm === "";
        return true;
      });
    }

    // User Level filter (supports multi-select top cards + dropdown)
    if (selectedTierCards.length > 0) {
      result = result.filter((u) => {
        const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
        const tier = (comp.badgeTier || u.badge_tier || "bronze").toLowerCase();
        const matchesTier = selectedTierCards.includes(tier);
        const matchesVip = selectedTierCards.includes("vip") && Boolean(u.is_vip);
        return matchesTier || matchesVip;
      });
    } else if (levelFilter !== "all") {
      result = result.filter((u) => {
        const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
        const tier = (comp.badgeTier || u.badge_tier || "bronze").toLowerCase();
        if (levelFilter === "vip") return Boolean(u.is_vip);
        return tier === levelFilter;
      });
    }

    // Profession filter
    if (professionFilter !== "all") {
      result = result.filter((u) => {
        if (professionFilter === "not_set") return !u.profession;
        return (u.profession || "").toLowerCase() === professionFilter.toLowerCase();
      });
    }

    // Sort
    result.sort((a, b) => {
      if (sortOption === "username_asc") {
        const nameA = (a.display_name || a.full_name || a.username || "").toLowerCase();
        const nameB = (b.display_name || b.full_name || b.username || "").toLowerCase();
        return nameA.localeCompare(nameB);
      }
      if (sortOption === "username_desc") {
        const nameA = (a.display_name || a.full_name || a.username || "").toLowerCase();
        const nameB = (b.display_name || b.full_name || b.username || "").toLowerCase();
        return nameB.localeCompare(nameA);
      }
      if (sortOption === "profession_asc") {
        const pA = (a.profession || "").toLowerCase();
        const pB = (b.profession || "").toLowerCase();
        return pA.localeCompare(pB);
      }
      if (colSortField) {
        const valA = String(a[colSortField] || "").toLowerCase();
        const valB = String(b[colSortField] || "").toLowerCase();
        if (valA < valB) return colSortOrder === "asc" ? -1 : 1;
        if (valA > valB) return colSortOrder === "asc" ? 1 : -1;
        return 0;
      }
      if (sortOption === "oldest") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      // Default: newest first
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return result;
  }, [users, searchQuery, roleFilter, levelFilter, selectedTierCards, professionFilter, sortOption, colSortField, colSortOrder]);

  // Reset to first page when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, professionFilter, sortOption]);

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const currentUsers = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredUsers.slice(start, start + itemsPerPage);
  }, [filteredUsers, currentPage, itemsPerPage]);

  // CSV Export Function
  const handleExportCSV = () => {
    if (filteredUsers.length === 0) {
      alert("No user records to export.");
      return;
    }

    const headers = [
      "S.No",
      "User ID",
      "Full Name",
      "Display Name",
      "Username",
      "Email",
      "Phone",
      "Role",
      "Profession",
      "Education",
      "Date of Birth",
      "Bio",
      "Verified",
      "Joined Date",
    ];

    const escapeCSV = (val: any) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = filteredUsers.map((u, i) => [
      i + 1,
      u.id || "",
      u.full_name || "",
      u.display_name || "",
      u.username || "",
      u.email || "",
      u.phone || "",
      displayRole(u.role),
      u.profession || "",
      u.education || "",
      u.dob || "",
      u.bio || "",
      u.verified ? "Yes" : "No",
      u.created_at || "",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.map(escapeCSV).join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `users_export_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Distinct professions for dropdown
  const distinctProfessions = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => {
      if (u.profession && u.profession.trim()) set.add(u.profession.trim());
    });
    return Array.from(set).sort();
  }, [users]);

  // Stats Counters
  const adminCount = useMemo(() => {
    return users.filter((u) => {
      const r = (u.role || "").toLowerCase().replace(/[\s_]+/g, "");
      return ["ceo", "superadmin", "jobadmin", "admin"].includes(r);
    }).length;
  }, [users]);

  const emailVerifiedCount = useMemo(() => {
    return users.filter((u) => Boolean(u.verified || u.email_verified)).length;
  }, [users]);

  const phoneVerifiedCount = useMemo(() => {
    return users.filter((u) => Boolean(u.phone_verified)).length;
  }, [users]);

  const verifiedCount = useMemo(() => {
    return users.filter(
      (u) => Boolean(u.verified || u.email_verified) && Boolean(u.phone_verified)
    ).length;
  }, [users]);

  const phoneCount = useMemo(() => {
    return users.filter((u) => !!u.phone && u.phone.trim().length > 0).length;
  }, [users]);

  return (
    <div className="text-black flex flex-col">
      <section className="flex-1 w-full px-4 sm:px-6 lg:px-10 py-10 max-w-[1700px] mx-auto">
        {/* Page Top Header */}
        <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
          <div className="flex items-start gap-3">
            <div className="mt-1">
              <AdminQuickMenu />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Manage Users</h1>
                <span className="bg-black text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                  {users.length} Total
                </span>
              </div>
              <p className="text-gray-600 mt-1.5 text-sm sm:text-base max-w-2xl">
                Complete user registry with all Supabase profile details, contact information, credentials, and administrative permissions.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab("all");
              setSelectedTierCards([]);
              setRoleFilter("all");
              setLevelFilter("all");
              setVerificationFilter("all");
            }}
            className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-gray-300 shadow-sm flex items-center gap-3 text-left transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-800 shrink-0">
              <Users size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold text-gray-900">{users.length}</div>
              <div className="text-[11px] text-gray-500 font-medium leading-tight">Registered Accounts</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("all");
              setRoleFilter("ceo");
            }}
            className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-purple-300 shadow-sm flex items-center gap-3 text-left transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-700 shrink-0">
              <ShieldCheck size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold text-gray-900">{adminCount}</div>
              <div className="text-[11px] text-gray-500 font-medium leading-tight">Admins & Staff</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("levels");
              setVerificationFilter("verified");
            }}
            className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-emerald-300 shadow-sm flex items-center gap-3 text-left transition cursor-pointer"
            title="Users who verified BOTH Email and Phone"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700 shrink-0">
              <UserCheck size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold text-gray-900">{verifiedCount}</div>
              <div className="text-[11px] text-gray-500 font-medium leading-tight">Verified Users</div>
              <div className="text-[10px] text-emerald-700 font-semibold">Email + Phone</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("verifications");
              setVerifChannelFilter("email");
            }}
            className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-teal-300 shadow-sm flex items-center gap-3 text-left transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-teal-700 shrink-0">
              <Mail size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold text-gray-900">{emailVerifiedCount}</div>
              <div className="text-[11px] text-gray-500 font-medium leading-tight">Verified Emails</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("levels");
              setVerificationFilter("phone");
            }}
            className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-blue-300 shadow-sm flex items-center gap-3 text-left transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-700 shrink-0">
              <PhoneCall size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold text-gray-900">{phoneCount}</div>
              <div className="text-[11px] text-gray-500 font-medium leading-tight">Registered Phones</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("verifications");
              setVerifChannelFilter("phone");
            }}
            className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-green-300 shadow-sm flex items-center gap-3 text-left transition cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-700 shrink-0">
              <CheckCircle2 size={19} />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-bold text-gray-900">{phoneVerifiedCount}</div>
              <div className="text-[11px] text-gray-500 font-medium leading-tight">Verified Phones</div>
            </div>
          </button>
        </div>

        {/* User Tier Breakdown (6 Cards incl. VIP — Multi-Select) */}
        <div className="mb-6 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-gray-500">
              Member Tiers &amp; VIP (Click one or multiple cards to filter)
            </span>
            {selectedTierCards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTierCards([]);
                  setLevelsTierFilter("all");
                  setLevelsPage(1);
                }}
                className="font-bold text-black underline hover:text-gray-700 cursor-pointer"
              >
                Clear Selection ({selectedTierCards.length} selected)
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(() => {
              let vipCount = 0;
              const tierCounts = users.reduce(
                (acc: Record<string, number>, u: any) => {
                  const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
                  acc[comp.badgeTier] = (acc[comp.badgeTier] || 0) + 1;
                  if (u.is_vip) vipCount++;
                  return acc;
                },
                { bronze: 0, silver: 0, gold: 0, platinum: 0, diamond: 0 }
              );
              return [
                { key: "bronze", label: "🥉 Bronze", value: tierCounts.bronze, sub: "0–44%", color: "text-amber-800", border: "hover:border-amber-300" },
                { key: "silver", label: "🥈 Silver", value: tierCounts.silver, sub: "45–65%", color: "text-slate-700", border: "hover:border-slate-300" },
                { key: "gold", label: "🥇 Gold", value: tierCounts.gold, sub: "66–80%", color: "text-yellow-700", border: "hover:border-yellow-300" },
                { key: "platinum", label: "💎 Platinum", value: tierCounts.platinum, sub: "81–90%", color: "text-cyan-700", border: "hover:border-cyan-300" },
                { key: "diamond", label: "👑 Diamond", value: tierCounts.diamond, sub: "91–100%", color: "text-purple-700", border: "hover:border-purple-300" },
                { key: "vip", label: "⭐ VIP", value: vipCount, sub: "VIP Members", color: "text-amber-600", border: "hover:border-amber-400" },
              ];
            })().map((tier) => {
              const isSelected = selectedTierCards.includes(tier.key);
              return (
                <button
                  key={tier.key}
                  type="button"
                  onClick={() => toggleTierCard(tier.key)}
                  className={`p-3.5 rounded-2xl border shadow-sm text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-slate-900 text-white border-slate-900 ring-2 ring-black"
                      : `bg-white border-gray-200 ${tier.border}`
                  }`}
                >
                  <div className={`text-[11px] font-bold uppercase ${isSelected ? "text-slate-300" : "text-gray-500"}`}>
                    {tier.label}
                  </div>
                  <div className={`text-2xl font-extrabold tabular-nums mt-0.5 ${isSelected ? "text-white" : tier.color}`}>
                    {tier.value}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${isSelected ? "text-slate-300" : "text-gray-400"}`}>
                    {tier.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Navigation Tabs (Matching Manage Companies) */}
        <div className="flex items-center gap-2 border-b border-gray-200 mb-6 pb-px overflow-x-auto">
          <button
            onClick={() => setActiveTab("all")}
            className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === "all"
                ? "border-black text-black font-extrabold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            <Users size={16} />
            <span>All Users ({users.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("levels")}
            className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === "levels"
                ? "border-black text-black font-extrabold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            <Award size={16} />
            <span>User Levels & Verification</span>
          </button>

          <button
            onClick={() => setActiveTab("verifications")}
            className={`px-5 py-3 text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === "verifications"
                ? "border-black text-black font-extrabold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            <ShieldCheck size={16} />
            <span>Email &amp; Phone Verifications</span>
            {pendingPhoneVerifications.length > 0 && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                {pendingPhoneVerifications.length} pending
              </span>
            )}
          </button>
        </div>

        {/* Role update alert message */}
        {saveMsg && (
          <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-5 py-3.5 rounded-2xl text-sm font-semibold flex items-center gap-2 shadow-sm animate-in fade-in duration-200">
            <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
            <span>{saveMsg}</span>
          </div>
        )}

        {/* TAB 1: ALL USERS DIRECTORY */}
        <div {...swipeHandlers}>
        {activeTab === "all" && (
          <div>
          {/* Controls Bar: Search, Filters & CSV Export */}
        <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[300px]">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search by name, email, phone, profession..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-black cursor-pointer"
            >
              <option value="all">All Roles</option>
              <option value="ceo">CEO</option>
              <option value="superadmin">Super Admin</option>
              <option value="jobadmin">Job Admin</option>
              <option value="user">User</option>
            </select>

            {/* Profession Filter */}
            <select
              value={professionFilter}
              onChange={(e) => setProfessionFilter(e.target.value)}
              className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-black cursor-pointer max-w-[200px] truncate"
            >
              <option value="all">All Professions</option>
              {distinctProfessions.map((prof) => (
                <option key={prof} value={prof}>
                  {prof}
                </option>
              ))}
              <option value="not_set">Not Set</option>
            </select>

            {/* Sort Options */}
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-black cursor-pointer"
            >
              <option value="recent">Joined — Newest First</option>
              <option value="oldest">Joined — Oldest First</option>
              <option value="username_asc">Name — A to Z</option>
              <option value="username_desc">Name — Z to A</option>
              <option value="profession_asc">Profession — A to Z</option>
            </select>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchData}
              title="Refresh Data"
              className="p-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 transition"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white hover:bg-gray-800 text-xs sm:text-sm font-semibold transition shadow-sm"
            >
              <Download size={15} /> Export CSV
            </button>
          </div>
        </div>

        {/* Results summary chip */}
        <div className="flex items-center justify-between text-xs text-gray-500 font-medium px-1 mb-3">
          <div>
            Showing{" "}
            <strong className="text-gray-900">
              {filteredUsers.length === 0
                ? 0
                : `${(currentPage - 1) * itemsPerPage + 1}–${Math.min(
                    currentPage * itemsPerPage,
                    filteredUsers.length
                  )}`}
            </strong>{" "}
            of <strong className="text-gray-900">{filteredUsers.length}</strong>{" "}
            {filteredUsers.length === 1 ? "user" : "users"}
            {filteredUsers.length !== users.length && (
              <span className="text-gray-400 ml-1">({users.length} total)</span>
            )}
            {(searchQuery || roleFilter !== "all" || levelFilter !== "all" || professionFilter !== "all") && (
              <span
                className="ml-2 text-blue-600 font-semibold cursor-pointer hover:underline"
                onClick={() => {
                  setSearchQuery("");
                  setRoleFilter("all");
                  setLevelFilter("all");
                  setProfessionFilter("all");
                }}
              >
                (Clear filters)
              </span>
            )}
          </div>
          <div className="hidden sm:block text-gray-400">
            Scroll horizontally to view all columns →
          </div>
        </div>

        {/* Table Container */}
        {loading ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-16 text-center shadow-sm">
            <RefreshCw size={28} className="animate-spin mx-auto text-gray-400 mb-3" />
            <div className="text-gray-500 font-medium text-sm">Loading user database...</div>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-16 text-center shadow-sm">
            <Users size={32} className="mx-auto text-gray-300 mb-3" />
            <h3 className="text-lg font-bold text-gray-800">No users found</h3>
            <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
              No registered user records matched your search query or filters.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1280px]">
                <thead>
                  <tr className="bg-gray-50/90 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="px-4 py-3.5 text-center w-12">#</th>
                    <th className="px-4 py-3.5 min-w-[240px] cursor-pointer hover:bg-gray-100" onClick={() => handleColSort("full_name")}>
                      Member {colSortField === "full_name" && (colSortOrder === "asc" ? "↑" : "↓")}
                    </th>
                    <th className="px-4 py-3.5 min-w-[140px] cursor-pointer hover:bg-gray-100" onClick={() => handleColSort("display_name")}>
                      Display Name {colSortField === "display_name" && (colSortOrder === "asc" ? "↑" : "↓")}
                    </th>
                    <th className="px-4 py-3.5 min-w-[200px] cursor-pointer hover:bg-gray-100" onClick={() => handleColSort("email")}>
                      Email {colSortField === "email" && (colSortOrder === "asc" ? "↑" : "↓")}
                    </th>
                    <th className="px-4 py-3.5 min-w-[160px]">Phone</th>
                    <th className="px-4 py-3.5 min-w-[150px] cursor-pointer hover:bg-gray-100" onClick={() => handleColSort("role")}>
                      Role {colSortField === "role" && (colSortOrder === "asc" ? "↑" : "↓")}
                    </th>
                    <th className="px-4 py-3.5 min-w-[180px] cursor-pointer hover:bg-gray-100" onClick={() => handleColSort("profession")}>
                      Profession {colSortField === "profession" && (colSortOrder === "asc" ? "↑" : "↓")}
                    </th>
                    <th className="px-4 py-3.5 min-w-[160px]">Education</th>
                    <th className="px-4 py-3.5 min-w-[120px]">DOB</th>
                    <th className="px-4 py-3.5 min-w-[100px] text-center">Verified</th>
                    <th className="px-4 py-3.5 min-w-[130px]">Joined</th>
                    <th className="px-4 py-3.5 text-right sticky right-0 bg-gray-50/95 min-w-[110px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {currentUsers.map((u, i) => {
                    const profBadge = getProfessionBadge(u.profession);
                    const waUrl = getWhatsAppUrl(u.phone);
                    const globalIndex = (currentPage - 1) * itemsPerPage + i + 1;

                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-gray-50/80 transition group"
                      >
                        {/* Serial number taking current page into account */}
                        <td className="px-4 py-3.5 text-center text-gray-400 font-medium">
                          {globalIndex}
                        </td>

                        {/* Member (Avatar + Full Name + @username — aligned with Tab 2) */}
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-black text-white font-bold flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                              {u.avatar_url ? (
                                <img src={u.avatar_url} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <span>{(u.full_name || u.display_name || u.username || "U").charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-gray-900 truncate max-w-[170px]">
                                {u.full_name || u.display_name || "—"}
                              </div>
                              {u.username ? (
                                <a
                                  href={`/profile/${encodeURIComponent(u.username)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] font-mono text-gray-500 hover:text-blue-600 hover:underline inline-flex items-center gap-1"
                                  title="View public profile"
                                >
                                  @{u.username}
                                  <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 text-gray-400 transition" />
                                </a>
                              ) : (
                                <span className="text-[11px] text-gray-400">—</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Display Name */}
                        <td className="px-4 py-3.5 font-medium text-gray-800">
                          {u.display_name ? (
                            <span className="bg-gray-100 text-gray-800 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-gray-200/60">
                              {u.display_name}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Email */}
                        <td className="px-4 py-3.5">
                          {u.email ? (
                            <div className="flex items-center gap-1.5">
                              <a
                                href={`mailto:${u.email}`}
                                className="text-gray-700 hover:text-blue-600 hover:underline truncate max-w-[170px]"
                                title={u.email}
                              >
                                {u.email}
                              </a>
                              <button
                                onClick={() => handleCopy(u.email, `email_${u.id}`)}
                                className="text-gray-300 hover:text-gray-600 transition flex-shrink-0"
                                title="Copy Email"
                              >
                                {copiedField === `email_${u.id}` ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Phone */}
                        <td className="px-4 py-3.5">
                          {u.phone ? (
                            <div className="flex items-center gap-1.5">
                              <a
                                href={`tel:${u.phone}`}
                                className="font-mono text-gray-700 hover:text-blue-600 hover:underline"
                              >
                                {u.phone}
                              </a>
                              <button
                                onClick={() => handleCopy(u.phone, `phone_${u.id}`)}
                                className="text-gray-300 hover:text-gray-600 transition flex-shrink-0"
                                title="Copy Phone"
                              >
                                {copiedField === `phone_${u.id}` ? (
                                  <Check size={12} className="text-emerald-600" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-600 hover:text-emerald-700 flex-shrink-0"
                                  title="WhatsApp Chat"
                                >
                                  <MessageCircle size={13} />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Role (LockedRoleField with CEO edit) */}
                        <td className="px-4 py-3.5">
                          <LockedRoleField
                            userObj={u}
                            isSelf={loggedUser?.id === u.id}
                            isCEO={isCEO}
                            onSave={handleSaveRole}
                          />
                        </td>

                        {/* Profession */}
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${profBadge.bg}`}
                          >
                            {profBadge.label}
                          </span>
                        </td>

                        {/* Education */}
                        <td className="px-4 py-3.5 text-gray-800">
                          {u.education ? (
                            <span className="truncate max-w-[150px] block" title={u.education}>
                              {u.education}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* DOB */}
                        <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">
                          {formatDate(u.dob)}
                        </td>

                        {/* Verified status */}
                        <td className="px-4 py-3.5 text-center">
                          {u.verified ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              <CheckCircle2 size={11} /> Verified
                            </span>
                          ) : (
                            <span className="inline-block text-[11px] font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                              No
                            </span>
                          )}
                        </td>

                        {/* Joined Date */}
                        <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">
                          {formatDate(u.created_at)}
                        </td>

                        {/* Actions (Sticky Right) */}
                        <td className="px-4 py-3.5 text-right sticky right-0 bg-white group-hover:bg-gray-50 transition shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.03)]">
                          <div className="flex items-center justify-end">
                            <UserSettingsActionMenu
                              user={u}
                              onView={() => setSelectedUser(u)}
                              onDelete={() => handleDeleteUser(u)}
                              canDelete={isCEO && u.id !== loggedUser?.id}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination Controls */}
        {filteredUsers.length > 0 && (
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            itemsPerPage={itemsPerPage}
            totalItems={filteredUsers.length}
            onPageChange={(page) => {
              setCurrentPage(page);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onItemsPerPageChange={(sz) => {
              setItemsPerPage(sz);
              setCurrentPage(1);
            }}
            pageSizeOptions={[20, 50, 100]}
            itemLabel="users"
            className="mt-6"
          />
        )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: USER LEVELS & VERIFICATION                         */}
        {/* ======================================================== */}
        {activeTab === "levels" && (
          <div>
            {/* Tab 2 Controls Bar (Aligned at exact same height as Tab 1) */}
            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[300px]">
                {/* Search */}
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    placeholder="Search members by name, email, coa..."
                    value={levelsSearch}
                    onChange={(e) => {
                      setLevelsSearch(e.target.value);
                      setLevelsPage(1);
                    }}
                    className="w-full pl-10 pr-9 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black focus:bg-white transition"
                  />
                  {levelsSearch && (
                    <button
                      onClick={() => setLevelsSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Level Filter */}
                <select
                  value={selectedTierCards.length > 0 ? "all" : levelsTierFilter}
                  onChange={(e) => {
                    setSelectedTierCards([]);
                    setLevelsTierFilter(e.target.value);
                    setLevelsPage(1);
                  }}
                  className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-black cursor-pointer"
                >
                  <option value="all">
                    {selectedTierCards.length > 0
                      ? `Selected Cards (${selectedTierCards.length})`
                      : "All User Levels"}
                  </option>
                  <option value="bronze">🥉 Bronze Member</option>
                  <option value="silver">🥈 Silver Member</option>
                  <option value="gold">🥇 Gold Member</option>
                  <option value="platinum">💎 Platinum Member</option>
                  <option value="diamond">👑 Diamond Member</option>
                  <option value="vip">⭐ VIP Member</option>
                </select>

                {/* Verification Filter */}
                <select
                  value={verificationFilter}
                  onChange={(e) => {
                    setVerificationFilter(e.target.value);
                    setLevelsPage(1);
                  }}
                  className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-black cursor-pointer"
                >
                  <option value="all">All Verification Statuses</option>
                  <option value="verified">Email Verified Only</option>
                  <option value="unverified">Unverified Only</option>
                  <option value="phone">Has Phone Number</option>
                  <option value="coa">Has COA Registration</option>
                  <option value="vip">VIP Members Only</option>
                </select>
              </div>

              <div className="text-xs text-gray-500 font-semibold">
                Showing {filteredLevelsUsers.length} of {users.length} members
              </div>
            </div>

            {/* Tab 2 Table */}
            {loading ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-16 text-center shadow-sm">
                <RefreshCw size={28} className="animate-spin mx-auto text-gray-400 mb-3" />
                <div className="text-gray-500 font-medium text-sm">Loading levels database...</div>
              </div>
            ) : filteredLevelsUsers.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-16 text-center shadow-sm">
                <Award size={32} className="mx-auto text-gray-300 mb-3" />
                <h3 className="text-lg font-bold text-gray-800">No members found</h3>
                <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                  No members matched your level or verification filter.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1100px]">
                    <thead>
                      <tr className="bg-gray-50/90 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                        <th className="px-4 py-3.5 text-center w-12">#</th>
                        <th className="px-4 py-3.5 min-w-[240px]">Member</th>
                        <th className="px-4 py-3.5 min-w-[190px]">User Level</th>
                        <th className="px-4 py-3.5 min-w-[140px] text-center">Email Verified</th>
                        <th className="px-4 py-3.5 min-w-[140px] text-center">Phone Verified</th>
                        <th className="px-4 py-3.5 min-w-[160px]">COA Registration</th>
                        <th className="px-4 py-3.5 min-w-[140px] text-center">VIP Status</th>
                        <th className="px-4 py-3.5 text-right sticky right-0 bg-gray-50/95 min-w-[110px]">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {currentLevelsUsers.map((u, i) => {
                        const globalIndex = (levelsPage - 1) * levelsPerPage + i + 1;
                        const comp = u._liveComp || calculateProfileCompletion(u, u._educations || [], u._experiences || []);
                        const tier = (comp.badgeTier || u.badge_tier || "bronze").toLowerCase();
                        const badge = getBadgeDetails(tier as any, Boolean(u.is_vip));
                        const isDiamond = tier === "diamond";
                        const isEmailVerif = Boolean(u.verified || u.email_verified);
                        const isPhoneVerif = Boolean(u.phone_verified);

                        return (
                          <tr key={u.id} className="hover:bg-gray-50/80 transition group">
                            <td className="px-4 py-3.5 text-center text-gray-400 font-medium">
                              {globalIndex}
                            </td>

                            {/* Member info */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-black text-white font-bold flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                                  {u.avatar_url ? (
                                    <img src={u.avatar_url} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <span>{(u.full_name || u.display_name || u.username || "U").charAt(0).toUpperCase()}</span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-gray-900 truncate">
                                    {u.full_name || u.display_name || u.username}
                                  </div>
                                  <div className="text-[11px] text-gray-400 font-mono truncate">
                                    @{u.username || "—"}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* User Level */}
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.bg} ${badge.color} ${badge.border}`}
                                title={`Profile Completion: ${comp.percentage}%`}
                              >
                                <span>{badge.icon}</span>
                                <span>{badge.title}</span>
                                <span className="text-[10px] opacity-75 font-semibold">({comp.percentage}%)</span>
                              </span>
                            </td>

                            {/* Email Verified (locked once verified, shows email on hover) */}
                            <td className="px-4 py-3.5 text-center">
                              {isEmailVerif ? (
                                <span
                                  className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default"
                                  title={u.email || "Email verified"}
                                >
                                  ✓ Verified
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleToggleUserVerified(u.id, false)}
                                  className="px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer border bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                                  title={u.email ? `${u.email} — Click to mark verified` : "Click to mark verified"}
                                >
                                  Unverified
                                </button>
                              )}
                            </td>

                            {/* Phone Verified (tick status only, phone shown on hover) */}
                            <td className="px-4 py-3.5 text-center">
                              {isPhoneVerif ? (
                                <span
                                  className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default"
                                  title={u.phone ? `Phone verified: ${u.phone}` : "Phone verified"}
                                >
                                  ✓ Verified
                                </span>
                              ) : u.phone ? (
                                <span
                                  className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-400 border border-gray-200 cursor-default"
                                  title={`Unverified phone: ${u.phone}`}
                                >
                                  Unverified
                                </span>
                              ) : (
                                <span className="text-gray-300 italic">Not added</span>
                              )}
                            </td>

                            {/* COA Registration */}
                            <td className="px-4 py-3.5">
                              {u.coa_number ? (
                                <span className="bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-lg font-mono text-[11px] font-semibold">
                                  {u.coa_number}
                                </span>
                              ) : (
                                <span className="text-gray-300 italic text-xs">Not provided</span>
                              )}
                            </td>

                            {/* VIP Status */}
                            <td className="px-4 py-3.5 text-center">
                              {isDiamond ? (
                                <button
                                  onClick={() => handleToggleUserVip(u.id, Boolean(u.is_vip))}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer border ${
                                    u.is_vip
                                      ? "bg-amber-100 text-amber-900 border-amber-300 shadow-2xs"
                                      : "bg-white hover:bg-amber-50 text-amber-700 border-amber-300"
                                  }`}
                                  title={u.is_vip ? "VIP Active (Click to revoke)" : "Grant VIP Badge to this Diamond member"}
                                >
                                  <span>⭐</span>
                                  <span>{u.is_vip ? "VIP Active" : "Grant VIP"}</span>
                                </button>
                              ) : (
                                <span className="text-gray-300 text-[11px] italic">Diamond only</span>
                              )}
                            </td>

                            {/* Actions (Sticky Right) */}
                            <td className="px-4 py-3.5 text-right sticky right-0 bg-white group-hover:bg-gray-50 transition shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.03)]">
                              <div className="flex items-center justify-end">
                                <UserSettingsActionMenu
                                  user={u}
                                  onView={() => setSelectedUser(u)}
                                  onDelete={() => handleDeleteUser(u)}
                                  canDelete={isCEO && u.id !== loggedUser?.id}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Tab 2 Pagination */}
                {filteredLevelsUsers.length > 0 && (
                  <PaginationControls
                    currentPage={levelsPage}
                    totalPages={totalLevelsPages}
                    itemsPerPage={levelsPerPage}
                    totalItems={filteredLevelsUsers.length}
                    onPageChange={(page) => {
                      setLevelsPage(page);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    onItemsPerPageChange={(sz) => {
                      setLevelsPerPage(sz);
                      setLevelsPage(1);
                    }}
                    pageSizeOptions={[20, 50, 100]}
                    itemLabel="members"
                    className="p-4 border-t border-gray-100 bg-white"
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: EMAIL & PHONE VERIFICATIONS                       */}
        {/* ======================================================== */}
        {activeTab === "verifications" && (
          <div className="space-y-6">
            {/* Tab 3 Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-700">
                  <Phone size={20} />
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">{pendingPhoneVerifications.length}</div>
                  <div className="text-xs text-gray-500 font-medium">Pending Phone Verifications</div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
                  <PhoneCall size={20} />
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">
                    {users.filter((u) => Boolean(u.phone_verified)).length}
                  </div>
                  <div className="text-xs text-gray-500 font-medium">Phone / WhatsApp Verified</div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-700">
                  <Mail size={20} />
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">
                    {users.filter((u) => Boolean(u.email_verified || u.verified)).length}
                  </div>
                  <div className="text-xs text-gray-500 font-medium">Email Verified Users</div>
                </div>
              </div>
            </div>

            {/* Channel Toggle & Search Bar */}
            <div className="bg-white p-4 rounded-3xl border border-gray-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVerifChannelFilter("phone")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    verifChannelFilter === "phone"
                      ? "bg-black text-white shadow-xs"
                      : "bg-gray-100 text-gray-600 hover:text-black"
                  }`}
                >
                  <MessageCircle size={14} />
                  <span>Phone / WhatsApp ({pendingPhoneVerifications.length} pending)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVerifChannelFilter("email")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    verifChannelFilter === "email"
                      ? "bg-black text-white shadow-xs"
                      : "bg-gray-100 text-gray-600 hover:text-black"
                  }`}
                >
                  <Mail size={14} />
                  <span>Email Verifications ({users.filter((u) => !u.email_verified && !u.verified).length} unverified)</span>
                </button>
              </div>

              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search by name, username, email, phone..."
                  value={verifSearch}
                  onChange={(e) => setVerifSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-black focus:bg-white transition"
                />
              </div>
            </div>

            {/* SUB-VIEW A: PHONE / WHATSAPP VERIFICATIONS */}
            {verifChannelFilter === "phone" && (() => {
              const q = verifSearch.trim().toLowerCase();
              const filteredPending = pendingPhoneVerifications.filter((u) =>
                !q ||
                (u.full_name || "").toLowerCase().includes(q) ||
                (u.username || "").toLowerCase().includes(q) ||
                (u.email || "").toLowerCase().includes(q) ||
                (u.phone || "").toLowerCase().includes(q)
              );
              const verifiedPhoneUsers = users.filter((u) => {
                if (!u.phone_verified) return false;
                if (!q) return true;
                return (
                  (u.full_name || "").toLowerCase().includes(q) ||
                  (u.username || "").toLowerCase().includes(q) ||
                  (u.email || "").toLowerCase().includes(q) ||
                  (u.phone || "").toLowerCase().includes(q)
                );
              });

              return (
                <div className="space-y-6">
                  {/* Pending Phone Verifications */}
                  <div className="space-y-3">
                    <div>
                      <h4 className="text-sm font-extrabold text-gray-900">
                        Pending Phone / WhatsApp Verifications ({filteredPending.length})
                      </h4>
                      <p className="text-xs text-gray-500">
                        Send a 1-click verification link to their WhatsApp, or click Mark Verified Now once confirmed.
                      </p>
                    </div>

                    {filteredPending.length === 0 ? (
                      <div className="p-8 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                        No pending phone verifications found.
                      </div>
                    ) : (
                      <div className="bg-white border border-amber-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                        {filteredPending.map((u) => (
                          <div
                            key={u.id}
                            className="px-4 py-3 hover:bg-amber-50/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                                <Phone size={15} />
                              </div>
                              <div className="truncate">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-extrabold text-gray-900 truncate">
                                    {u.full_name || u.username || "Candidate"}
                                  </span>
                                  {u.requestedExplicitly && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                      Requested
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-gray-400 block truncate">
                                  {u.username ? `@${u.username} • ` : ""}{u.email}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-gray-800 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200">
                                {u.phone}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={verifyingUserId === u.id}
                                onClick={() => handleAdminSendPhoneVerifyLink(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-lg border border-emerald-200 transition cursor-pointer disabled:opacity-50"
                              >
                                <MessageCircle size={12} />
                                <span>Send Verify Link on WhatsApp</span>
                              </button>

                              <button
                                type="button"
                                disabled={verifyingUserId === u.id}
                                onClick={() => handleAdminMarkPhoneVerified(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition cursor-pointer disabled:opacity-50 shadow-2xs"
                              >
                                <Check size={12} />
                                <span>{verifyingUserId === u.id ? "Verifying..." : "Mark Verified Now"}</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Verified Mobile & WhatsApp Users */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-extrabold text-gray-900">Verified Mobile &amp; WhatsApp Users</h4>
                        <p className="text-xs text-gray-500">
                          Members who completed phone / WhatsApp verification (+5% profile score).
                        </p>
                      </div>
                      <span className="text-xs text-gray-500 font-semibold">
                        Total Verified: {verifiedPhoneUsers.length}
                      </span>
                    </div>

                    {verifiedPhoneUsers.length === 0 ? (
                      <div className="p-8 text-center bg-white border border-gray-200 rounded-2xl text-xs text-gray-400">
                        No phone verified users found.
                      </div>
                    ) : (
                      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                        {verifiedPhoneUsers.map((u) => (
                          <div
                            key={u.id}
                            className="px-4 py-3 hover:bg-slate-50 transition flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-[220px] max-w-[260px] shrink-0">
                              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <ShieldCheck size={16} />
                              </div>
                              <div className="truncate">
                                <span className="font-extrabold text-gray-900 block truncate">
                                  {u.full_name || u.display_name || u.username || "Member"}
                                </span>
                                <span className="text-[11px] text-gray-400 block truncate">{u.email}</span>
                              </div>
                            </div>

                            <div className="flex-1 min-w-0 flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-gray-800 bg-gray-50 px-2 py-0.5 rounded border border-gray-200">
                                {u.phone || "Not on file"}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                ✓ Phone Verified (+5%)
                              </span>
                            </div>

                            {u.phone && (
                              <a
                                href={`https://wa.me/${String(u.phone).replace(/\D/g, "").length === 10 ? "91" + String(u.phone).replace(/\D/g, "") : String(u.phone).replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-lg border border-emerald-200"
                              >
                                <MessageCircle size={12} />
                                <span>Chat</span>
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* SUB-VIEW B: EMAIL VERIFICATIONS */}
            {verifChannelFilter === "email" && (() => {
              const q = verifSearch.trim().toLowerCase();
              const emailUsers = [...users]
                .filter((u) => {
                  if (!u.email) return false;
                  if (!q) return true;
                  return (
                    (u.full_name || "").toLowerCase().includes(q) ||
                    (u.username || "").toLowerCase().includes(q) ||
                    (u.email || "").toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => {
                  const aVer = Boolean(a.email_verified || a.verified);
                  const bVer = Boolean(b.email_verified || b.verified);
                  if (aVer !== bVer) return aVer ? 1 : -1;
                  return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
                });

              return (
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs divide-y divide-gray-100">
                  {emailUsers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400">No users matched your search.</div>
                  ) : (
                    emailUsers.map((u) => {
                      const isEmailVerified = Boolean(u.email_verified || u.verified);
                      return (
                        <div
                          key={u.id}
                          className="px-4 py-3 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isEmailVerified
                                  ? "bg-emerald-50 text-emerald-600"
                                  : "bg-amber-50 text-amber-600"
                              }`}
                            >
                              <Mail size={15} />
                            </div>
                            <div className="truncate">
                              <div className="font-extrabold text-gray-900 truncate">
                                {u.full_name || u.display_name || u.username || "Member"}
                              </div>
                              <div className="text-[11px] text-gray-500 font-mono truncate">{u.email}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                isEmailVerified
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-gray-100 text-gray-600 border-gray-200"
                              }`}
                            >
                              {isEmailVerified ? "✓ Email Verified" : "Unverified"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {!isEmailVerified && (
                              <button
                                type="button"
                                disabled={sendingEmailUserId === u.id}
                                onClick={() => handleAdminSendEmailVerifyLink(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold rounded-lg border border-blue-200 transition cursor-pointer disabled:opacity-50"
                              >
                                <Mail size={12} />
                                <span>{sendingEmailUserId === u.id ? "Sending..." : "Send Verify Email"}</span>
                              </button>
                            )}

                            {isEmailVerified ? (
                              <span
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-bold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                                title={u.email || "Email verified"}
                              >
                                <Check size={12} />
                                <span>Email Verified</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleUserVerified(u.id, false)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-bold rounded-lg transition cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                                title={u.email ? `${u.email} — Click to mark verified` : "Click to mark verified"}
                              >
                                <Check size={12} />
                                <span>Mark Email Verified</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })()}
          </div>
        )}
        </div>
      </section>

      {/* User Detail Modal */}
      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onCopy={handleCopy}
          copiedField={copiedField}
          canDelete={isCEO && selectedUser.id !== loggedUser?.id}
          onDeleteUser={handleDeleteUser}
        />
      )}

      {/* Delete User Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Remove User Account</h3>
                <p className="text-xs text-gray-500">Permanent action • Cannot be undone</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Are you sure you want to remove{" "}
              <strong className="text-gray-900">
                {userToDelete.full_name || userToDelete.display_name || userToDelete.username || "this user"}
              </strong>{" "}
              {userToDelete.username && (
                <span className="font-mono text-gray-500">(@{userToDelete.username})</span>
              )}
              ? Their account profile and saved data will be permanently removed.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setUserToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteUser}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-sm transition flex items-center gap-2 cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" /> Removing...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} /> Yes, Remove User
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
