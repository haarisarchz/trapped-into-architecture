"use client";
import Link from "next/link";
import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AdminQuickMenu from "@/components/admin/AdminQuickMenu";
import { getAdminAuthHeaders, verifyClientAdminSession } from "@/components/admin/AdminRouteGuard";
import { GENERAL_ADMIN_ROLES } from "@/lib/adminRoles";
import { useSwipeTabs } from "@/hooks/useSwipeTabs";
import { 
  X, 
  Mail, 
  Phone, 
  MessageCircle, 
  Search, 
  RefreshCw, 
  Trash2, 
  Inbox, 
  Settings, 
  Send,
  ChevronRight,
  Lightbulb,
  UploadCloud,
  Plus,
  MessageSquare,
  User,
  Clock,
  ExternalLink,
  CheckCircle2,
  Image as ImageIcon
} from "lucide-react";
import { 
  SocialChannel, 
  parseChannels, 
  serializeChannels, 
  DEFAULT_TELEGRAM_CHANNELS, 
  DEFAULT_WHATSAPP_CHANNELS 
} from "@/lib/channels";

interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface ChatMessage {
  id: string;
  session_id: string;
  sender: "visitor" | "admin";
  message: string;
  image_url?: string | null;
  status?: string | null;
  sender_name: string | null;
  sender_contact: string | null;
  client_ip?: string | null;
  is_read?: boolean;
  created_at: string;
}

interface ChatSessionGroup {
  sessionId: string;
  senderName: string;
  senderContact: string | null;
  clientIp: string | null;
  status: "active" | "resolved";
  lastMessage: string;
  lastMessageAt: string;
  messageCount: number;
  unreadCount: number;
  messages: ChatMessage[];
}

const LockedField = ({ label, value, onChange, fieldKey, type = "text", subLabel, isTextarea = false }: any) => {
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value);
  const [saving, setSaving] = useState(false);
  
  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleSave = async (e: any) => {
     e.preventDefault();
     if (!fieldKey) {
        setIsEditing(false);
        if (onChange) onChange(localValue);
        return;
     }
     let finalVal = localValue;
     if (type === "url" && finalVal && typeof finalVal === "string") {
       finalVal = finalVal.trim();
       if (finalVal && !/^https?:\/\//i.test(finalVal)) {
         finalVal = "https://" + finalVal;
       }
     }
     setSaving(true);
     const { error } = await supabase.from('site_settings').update({ [fieldKey]: finalVal }).eq('id', 'global');
     setSaving(false);
     if (error) {
       alert("Failed to save: " + error.message);
       return;
     }
     setLocalValue(finalVal);
     if (onChange) onChange(finalVal);
     setIsEditing(false);
  };
  
  return (
    <div>
      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center justify-between">
        <span>{label}</span>
        {!isEditing && (
          <button type="button" onClick={() => setIsEditing(true)} className="text-blue-500 hover:text-blue-700 text-xs font-semibold cursor-pointer">
             ✎ Edit
          </button>
        )}
      </label>
      {subLabel && <p className="text-xs text-gray-400 mb-2">{subLabel}</p>}
      
      {isEditing ? (
        <div className="space-y-2 mt-1">
          {isTextarea ? (
             <textarea 
               rows={3} 
               value={localValue || ''} 
               onChange={(e) => setLocalValue(e.target.value)} 
               className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-black outline-none bg-white text-black" 
             />
          ) : (
             <input 
               type={type} 
               value={localValue || ''} 
               onChange={(e) => setLocalValue(e.target.value)} 
               className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-black outline-none bg-white text-black" 
             />
          )}
          <div className="flex gap-2">
            <button 
              type="button" 
              onClick={handleSave} 
              disabled={saving}
              className="px-4 py-1.5 bg-black text-white text-xs font-bold rounded-lg hover:bg-gray-800 transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button 
              type="button" 
              onClick={() => { setLocalValue(value); setIsEditing(false); }} 
              className="px-3 py-1.5 border border-gray-200 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-50 transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-800 break-all select-all">
          {value || <span className="text-gray-400 italic font-normal">Not configured</span>}
        </div>
      )}
    </div>
  );
};

const MultiChannelManager = ({
  label,
  fieldKey,
  value,
  defaultFallback,
  onChange,
  icon,
  badgeText
}: {
  label: string;
  fieldKey: string;
  value: string;
  defaultFallback: SocialChannel[];
  onChange: (val: string) => void;
  icon?: React.ReactNode;
  badgeText?: string;
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [channels, setChannels] = useState<SocialChannel[]>(() => parseChannels(value, defaultFallback));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setChannels(parseChannels(value, defaultFallback));
  }, [value, defaultFallback]);

  const handleChannelChange = (index: number, key: "name" | "url", val: string) => {
    setChannels((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [key]: val };
      return copy;
    });
  };

  const handleAddChannel = () => {
    setChannels((prev) => [...prev, { name: "", url: "" }]);
  };

  const handleRemoveChannel = (index: number) => {
    setChannels((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    setSaving(true);
    const cleaned = channels
      .filter((c) => (c.name && c.name.trim()) || (c.url && c.url.trim()))
      .map((c) => {
        let u = (c.url || "").trim();
        if (u && !/^https?:\/\//i.test(u)) {
          u = "https://" + u;
        }
        return {
          name: (c.name || "Channel").trim(),
          url: u
        };
      });

    const serialized = serializeChannels(cleaned);
    const { error } = await supabase.from("site_settings").update({ [fieldKey]: serialized }).eq("id", "global");
    setSaving(false);

    if (error) {
      alert("Failed to save channels: " + error.message);
      return;
    }

    onChange(serialized);
    setIsEditing(false);
  };

  return (
    <div className="border border-gray-200 rounded-2xl p-4 bg-gray-50/50 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-bold text-sm text-gray-900">{label}</span>
          {badgeText && (
            <span className="text-[10px] bg-gray-200 text-gray-700 font-bold px-2 py-0.5 rounded-full">
              {channels.length} {channels.length === 1 ? "Channel" : "Channels"}
            </span>
          )}
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="text-blue-600 hover:text-blue-800 text-xs font-bold cursor-pointer"
          >
            ✎ Edit Channels
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-3 py-1 bg-black text-white text-xs font-bold rounded-lg hover:bg-gray-800 transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              onClick={() => {
                setChannels(parseChannels(value, defaultFallback));
                setIsEditing(false);
              }}
              className="px-2.5 py-1 border border-gray-200 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-100 transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2.5 pt-1">
          {channels.map((ch, idx) => (
            <div key={idx} className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-gray-200 shadow-2xs">
              <input
                type="text"
                placeholder="Channel Name (e.g. Tamil Nadu & Puducherry)"
                value={ch.name}
                onChange={(e) => handleChannelChange(idx, "name", e.target.value)}
                className="w-1/3 min-w-[130px] border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:ring-1 focus:ring-black outline-none"
              />
              <input
                type="url"
                placeholder="https://whatsapp.com/channel/... or https://t.me/..."
                value={ch.url}
                onChange={(e) => handleChannelChange(idx, "url", e.target.value)}
                className="flex-1 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-black outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => handleRemoveChannel(idx)}
                className="text-gray-400 hover:text-red-600 p-1.5 transition cursor-pointer"
                title="Remove channel"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddChannel}
            className="w-full py-2 border border-dashed border-gray-300 hover:border-gray-400 bg-white hover:bg-gray-50 rounded-xl text-xs font-bold text-gray-700 flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Another Channel</span>
          </button>
        </div>
      ) : (
        <div className="space-y-1.5 pt-1">
          {channels.length === 0 ? (
            <p className="text-xs text-gray-400 italic">No channels configured</p>
          ) : (
            channels.map((ch, idx) => (
              <div key={idx} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-gray-100 text-xs">
                <span className="font-bold text-gray-800">{ch.name || `Channel #${idx + 1}`}</span>
                <a
                  href={ch.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline truncate max-w-[240px] font-mono text-[11px]"
                >
                  {ch.url}
                </a>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

function formatChatDateTime(dateStr?: string) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  if (isToday) return `Today, ${timeStr}`;
  if (isYesterday) return `Yesterday, ${timeStr}`;

  const sameYear = d.getFullYear() === now.getFullYear();
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })}, ${timeStr}`;
}

export default function ContactSettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"chat" | "inbox" | "settings">("chat");
  const swipeHandlers = useSwipeTabs({
    tabs: ["chat", "inbox", "settings"] as const,
    activeTab,
    onChangeTab: setActiveTab,
  });
  const [loading, setLoading] = useState(true);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Direct Chat Messages State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState("");
  const [chatStatusFilter, setChatStatusFilter] = useState<"all" | "active" | "resolved">("all");
  const [activeAdminLightboxImg, setActiveAdminLightboxImg] = useState<string | null>(null);
  const [registeredProfiles, setRegisteredProfiles] = useState<any[]>([]);

  // Inquiries State
  const [allInquiries, setAllInquiries] = useState<ContactInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | "suggestions" | "general">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">("all");

  // Detailed Modal
  const [selectedItem, setSelectedItem] = useState<ContactInquiry | null>(null);

  // Site Settings Form State (Original exact columns)
  const [settings, setSettings] = useState({
    email: "",
    phone: "",
    whatsapp: "",
    contact_address: "",
    whatsapp_channel_url: "",
    website_url: "", // Telegram Community URL
    facebook: "",
    twitter: "",
    instagram: "",
    linkedin: "",
    logo_url: "",
    about_us: "",
    about_history: "",
    about_mission: "",
  });

  useEffect(() => {
    let active = true;
    const init = async () => {
      const auth = await verifyClientAdminSession(GENERAL_ADMIN_ROLES);
      if (!active) return;
      if (!auth.ok) {
        router.push(auth.reason === "insufficient_role" ? "/admin" : "/");
        return;
      }

      // Auto-redirect or switch tab based on URL query params
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const tabParam = urlParams.get("tab");
        if (tabParam === "sent") {
          router.replace("/admin/mails");
          return;
        }
        if (tabParam === "inbox" || tabParam === "chat" || tabParam === "settings") {
          setActiveTab(tabParam);
        }
        const sessionParam = urlParams.get("session");
        if (sessionParam) {
          setActiveSessionId(sessionParam);
          activeSessionIdRef.current = sessionParam;
        }
      }

      fetchSettings();
      fetchInquiries();
      fetchChatMessages();
      fetchRegisteredProfiles();
    };
    init();
    return () => {
      active = false;
    };
  }, [router]);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      let row: any = null;
      const { data, error } = await supabase
        .from("site_settings")
        .select("*")
        .eq("id", "global")
        .maybeSingle();

      if (data) {
        row = data;
      } else {
        if (error) console.warn("Client site_settings fetch error, trying API fallback:", error.message);
        const authHeaders = await getAdminAuthHeaders();
        const res = await fetch("/api/admin/site-settings", {
          cache: "no-store",
          headers: authHeaders,
        });
        const json = await res.json();
        if (json?.success && json?.data) {
          row = json.data;
        }
      }

      if (row) {
        setSettings({
          email: row.email || "",
          phone: row.phone || "",
          whatsapp: row.whatsapp || "",
          contact_address: row.contact_address || "",
          whatsapp_channel_url: row.whatsapp_channel_url || "",
          website_url: row.website_url || "",
          facebook: row.facebook || "",
          twitter: row.twitter || "",
          instagram: row.instagram || "",
          linkedin: row.linkedin || "",
          logo_url: row.logo_url || "",
          about_us: row.about_us || "",
          about_history: row.about_history || "",
          about_mission: row.about_mission || "",
        });
      }
    } catch (err: any) {
      console.error("Error fetching settings:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload an image file (PNG, JPG, SVG, etc.)");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert("File size should be less than 2MB");
      return;
    }

    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        const { error } = await supabase.from('site_settings').update({ logo_url: base64String }).eq('id', 'global');
        if (error) {
          alert("Failed to save logo automatically: " + error.message);
        }
        setSettings(prev => ({ ...prev, logo_url: base64String }));
        setUploadingLogo(false);
      };
      reader.readAsDataURL(file);
    } catch (error: any) {
      alert("Error uploading logo: " + error.message);
      setUploadingLogo(false);
    }
  };

  const fetchInquiries = async () => {
    try {
      setLoadingInquiries(true);
      const { data, error } = await supabase
        .from("contact_inquiries")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAllInquiries(data || []);
    } catch (err: any) {
      console.error("Error fetching inquiries:", err.message);
    } finally {
      setLoadingInquiries(false);
    }
  };

  const getCannedReplies = (name?: string | null) => {
    const raw = (name || "").trim();
    const isGeneric = !raw || /^visitor\b|^guest\b/i.test(raw);
    const displayName = isGeneric ? "" : raw;
    const greeting = displayName ? `Hi ${displayName}, thanks for reaching out! ` : "Hi! Thanks for reaching out! ";
    const hiName = displayName ? `Hi ${displayName}! ` : "Hi! ";

    return [
      { 
        label: "👋 Welcome & Jobs / WhatsApp", 
        text: `${greeting}You can explore all our latest verified architecture openings at https://trappedintoarchitecture.com/jobs or contact Admin directly on WhatsApp at +91 8608609661 for fast assistance.` 
      },
      { 
        label: "🌍 Dubai / Gulf Jobs", 
        text: `${hiName}Currently our portal is concentrated on verified architecture jobs across India. If you are specifically looking for Dubai / Gulf architecture opportunities, please contact Admin directly on WhatsApp at https://wa.me/918608609661 and we can guide you!` 
      },
      { 
        label: "⚡ Fast WhatsApp Reply", 
        text: `${hiName}It may take some time for Admin to reply here on the website. For an instant response and direct updates, please message Admin on WhatsApp: https://wa.me/918608609661` 
      },
      { 
        label: "📝 Ask Details to Register", 
        text: `Hi! Could you please share your name and WhatsApp number or email so Admin can register your verified profile and assist you directly?` 
      },
      { 
        label: "⭐ Register Free Profile", 
        text: `${hiName}You can create your free verified profile at https://trappedintoarchitecture.com/profile to bookmark vacancies, apply with 1-click, and get direct WhatsApp job alerts!` 
      },
      { 
        label: "🔍 Browse India Jobs", 
        text: `${hiName}You can browse and filter all active architecture vacancies across Chennai, Bangalore, Mumbai, Delhi, and all India at https://trappedintoarchitecture.com/jobs` 
      },
      { 
        label: "🏢 Post a Job / Hire", 
        text: `Hello! Architecture studios can post verified openings and internship drops directly at https://trappedintoarchitecture.com/post-a-job` 
      },
      { 
        label: "🤝 Studio Hiring Support", 
        text: `For urgent studio recruitment or hiring multiple architects, Admin can assist you directly on WhatsApp at https://wa.me/918608609661` 
      }
    ];
  };

  // Sync ref with state to prevent stale closure during polling
  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  // Auto-refresh chat messages every 6s while activeTab is chat
  useEffect(() => {
    if (activeTab !== "chat") return;
    const interval = setInterval(() => {
      fetchChatMessages(false);
    }, 6000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const fetchRegisteredProfiles = async () => {
    try {
      const { data } = await supabase
        .from("profiles")
        .select(
          "id, username, full_name, email, phone, whatsapp_number, avatar_url, profession, role, badge_tier, completion_percentage, email_verified, phone_verified, verified, created_at"
        )
        .limit(1000);
      if (data) setRegisteredProfiles(data);
    } catch (e) {
      console.warn("Failed to load registered profiles for lookup:", e);
    }
  };

  const findMatchingProfile = (senderName?: string | null, senderContact?: string | null) => {
    if (!registeredProfiles.length) return null;
    const contact = (senderContact || "").trim().toLowerCase();
    const contactDigits = contact.replace(/\D/g, "").slice(-10);

    if (contact) {
      const byContact = registeredProfiles.find((p) => {
        const pEmail = (p.email || "").trim().toLowerCase();
        if (contact.includes("@") && pEmail && pEmail === contact) return true;
        if (contactDigits.length === 10) {
          const pPhone = (p.phone || "").replace(/\D/g, "").slice(-10);
          const pWa = (p.whatsapp_number || "").replace(/\D/g, "").slice(-10);
          if ((pPhone && pPhone === contactDigits) || (pWa && pWa === contactDigits)) return true;
        }
        return false;
      });
      if (byContact) return byContact;
    }

    const cleanName = (senderName || "").trim().toLowerCase();
    if (cleanName && !/^visitor\b|^guest\b|^admin\b/i.test(cleanName)) {
      const byName = registeredProfiles.find(
        (p) =>
          (p.full_name || "").trim().toLowerCase() === cleanName ||
          (p.username || "").trim().toLowerCase() === cleanName
      );
      if (byName) return byName;
    }
    return null;
  };

  const fetchChatMessages = async (showLoading = true) => {
    try {
      if (showLoading) setLoadingChat(true);
      const res = await fetch("/api/chat?admin=true");
      if (res.ok) {
        const data = await res.json();
        const msgs: ChatMessage[] = data.messages || [];
        setChatMessages(msgs);
        // Only set default if no session is currently selected
        if (msgs.length > 0 && !activeSessionIdRef.current) {
          setActiveSessionId(msgs[0].session_id);
          activeSessionIdRef.current = msgs[0].session_id;
        }
      }
    } catch (err: any) {
      console.error("Error fetching chat messages:", err.message);
    } finally {
      if (showLoading) setLoadingChat(false);
    }
  };

  const toggleThreadResolveStatus = async (sessionId: string, currentStatus?: string) => {
    const nextStatus = currentStatus === "resolved" ? "active" : "resolved";
    try {
      await fetch("/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          status: nextStatus
        })
      });
      setChatMessages((prev) =>
        prev.map((m) =>
          m.session_id === sessionId
            ? { ...m, status: nextStatus, is_read: nextStatus === "resolved" }
            : m
        )
      );
    } catch (err: any) {
      alert("Error updating status: " + err.message);
    }
  };

  const handleDeleteChatSession = async (sessionId: string) => {
    if (!confirm("Are you sure you want to delete this entire visitor conversation thread?")) return;
    try {
      const res = await fetch(`/api/chat?sessionId=${sessionId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setChatMessages((prev) => prev.filter((m) => m.session_id !== sessionId));
        if (activeSessionId === sessionId) {
          setActiveSessionId(null);
        }
      } else {
        alert("Failed to delete chat thread.");
      }
    } catch (err: any) {
      alert("Error deleting chat: " + err.message);
    }
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !activeSessionId) return;

    setSendingReply(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: replyText.trim(),
          sender: "admin",
          senderName: "Admin Ti2A"
        })
      });

      if (res.ok) {
        const data = await res.json();
        const saved = data.message;
        if (saved) {
          setChatMessages((prev) => [saved, ...prev]);
        }
        setReplyText("");
      } else {
        alert("Failed to send reply. Please try again.");
      }
    } catch (err: any) {
      alert("Error sending reply: " + err.message);
    } finally {
      setSendingReply(false);
    }
  };

  // Group chat messages by session
  const chatSessions: ChatSessionGroup[] = useMemo(() => {
    const groups: { [key: string]: ChatMessage[] } = {};
    chatMessages.forEach((msg) => {
      const sid = msg.session_id || "unknown";
      if (!groups[sid]) groups[sid] = [];
      groups[sid].push(msg);
    });

    return Object.entries(groups)
      .map(([sessionId, msgs]) => {
        const sorted = [...msgs].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        const latest = sorted[sorted.length - 1];
        const identifiedMsg = sorted.find((m) => m.sender_name || m.sender_contact);
        const unreadCount = sorted.filter((m) => m.sender === "visitor" && !m.is_read).length;
        const isResolved = latest?.status === "resolved" || sorted.some(m => m.status === "resolved");

        // Detect visitor intent if anonymous to provide human-readable label
        const firstVisitorMsg = sorted.find((m) => m.sender === "visitor")?.message || "";
        const lowerFirst = firstVisitorMsg.toLowerCase();
        let intentLabel = "";
        if (lowerFirst.includes("verified architecture jobs") || lowerFirst.includes("looking for") || lowerFirst.includes("jobs")) {
          intentLabel = "Jobs Inquiry";
        } else if (lowerFirst.includes("post an architecture job") || lowerFirst.includes("post a job") || lowerFirst.includes("hire")) {
          intentLabel = "Studio Hiring";
        } else if (lowerFirst.includes("portfolio") || lowerFirst.includes("resume") || lowerFirst.includes("guidance")) {
          intentLabel = "Portfolio Review";
        } else if (lowerFirst.includes("feature") || lowerFirst.includes("question") || lowerFirst.includes("query")) {
          intentLabel = "Platform Query";
        }

        const fallbackName = intentLabel 
          ? `Visitor • ${intentLabel}` 
          : `Visitor #${sessionId.slice(0, 8)}`;

        return {
          sessionId,
          senderName: identifiedMsg?.sender_name || latest?.sender_name || fallbackName,
          senderContact: identifiedMsg?.sender_contact || latest?.sender_contact || null,
          clientIp: (latest as any)?.client_ip || null,
          status: (isResolved ? "resolved" : "active") as "active" | "resolved",
          lastMessage: latest?.message || (latest?.image_url ? "[Attached Screenshot]" : ""),
          lastMessageAt: latest?.created_at || "",
          messageCount: sorted.length,
          unreadCount,
          messages: sorted
        };
      })
      .filter((session) => {
        if (chatStatusFilter === "active" && session.status !== "active") return false;
        if (chatStatusFilter === "resolved" && session.status !== "resolved") return false;
        if (!chatSearchQuery.trim()) return true;
        const q = chatSearchQuery.toLowerCase();
        return (
          session.senderName.toLowerCase().includes(q) ||
          (session.senderContact && session.senderContact.toLowerCase().includes(q)) ||
          session.lastMessage.toLowerCase().includes(q) ||
          session.sessionId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  }, [chatMessages, chatSearchQuery, chatStatusFilter]);

  // Thread counts for All / Active / Resolved
  const threadCounts = useMemo(() => {
    const groups: { [key: string]: ChatMessage[] } = {};
    chatMessages.forEach((msg) => {
      const sid = msg.session_id || "unknown";
      if (!groups[sid]) groups[sid] = [];
      groups[sid].push(msg);
    });

    let total = 0;
    let active = 0;
    let resolved = 0;

    Object.values(groups).forEach((msgs) => {
      total++;
      const isResolved = msgs.some((m) => m.status === "resolved");
      if (isResolved) resolved++;
      else active++;
    });

    return { total, active, resolved };
  }, [chatMessages]);

  const activeSession = useMemo(() => {
    if (activeSessionId) {
      const found = chatSessions.find((s) => s.sessionId === activeSessionId);
      if (found) return found;
    }
    return chatSessions[0] || null;
  }, [chatSessions, activeSessionId]);

  const unreadChatCount = chatMessages.filter((m) => m.sender === "visitor" && !m.is_read).length;

  const toggleReadStatus = async (id: string, currentStatus: boolean, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { error } = await supabase
        .from("contact_inquiries")
        .update({ is_read: !currentStatus })
        .eq("id", id);

      if (error) throw error;
      setAllInquiries(prev => prev.map(inq => inq.id === id ? { ...inq, is_read: !currentStatus } : inq));
      if (selectedItem?.id === id) {
        setSelectedItem({ ...selectedItem, is_read: !currentStatus });
      }
    } catch (err: any) {
      alert("Error updating status: " + err.message);
    }
  };

  const deleteInquiry = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm("Are you sure you want to delete this message?")) return;
    try {
      const { error } = await supabase
        .from("contact_inquiries")
        .delete()
        .eq("id", id);

      if (error) throw error;
      setAllInquiries(prev => prev.filter(inq => inq.id !== id));
      if (selectedItem?.id === id) setSelectedItem(null);
    } catch (err: any) {
      alert("Error deleting message: " + err.message);
    }
  };

  // Filter out system emails (which belong to /admin/mails)
  const visitorInquiries = allInquiries.filter(item => {
    const subj = (item.subject || "").trim();
    const msg = (item.message || "").toLowerCase();
    const isSystemEmail =
      subj === "NOTIFIED_COMPANY_JOB_POSTING" ||
      subj === "COMPANY_JOB_EMAIL_SENT" ||
      subj === "COMPANY_JOB_EMAIL_PENDING" ||
      subj === "USER_VERIFICATION_SENT" ||
      subj === "VERIFICATION_NUDGE_SENT" ||
      subj.startsWith("PUSH_SENT_") ||
      subj === "USER_VERIFIED" ||
      subj === "ADMIN_DIRECT" ||
      subj === "NEW_USER_REGISTERED" ||
      subj.startsWith("[Direct Chat]") ||
      subj.startsWith("WHATSAPP_") ||
      subj.startsWith("USER_") ||
      subj.startsWith("COMPANY_") ||
      subj.startsWith("NOTIFIED_") ||
      subj.startsWith("NEW_") ||
      subj.startsWith("PHONE_VERIFICATION_") ||
      subj.startsWith("SUBSCRIBE_") ||
      subj.startsWith("UNSUBSCRIBE_") ||
      subj === "STUDIO_CLAIM_REQUEST" ||
      subj === "PASSWORD_RESET_ATTEMPT" ||
      subj === "EMAIL_DELIVERY_FAILED" ||
      subj === "ADMIN_PANEL_SEEN" ||
      (item.name === "Ti2A Activity" && !subj && !msg) ||
      subj.startsWith("[Live on Ti2A]") ||
      subj.startsWith("[Ti2A Alert]") ||
      msg.includes("verification code") ||
      msg.includes("outreach notification") ||
      msg.includes("claim your studio") ||
      msg.includes("dispatched email to") ||
      msg.includes("new user registered:") ||
      msg.includes("job posted — no company email");

    return !isSystemEmail;
  });

  const filteredInquiries = visitorInquiries.filter(item => {
    const isSuggestion =
      (item.subject || "").includes("[Suggestion]") ||
      (item.subject || "").toLowerCase().includes("suggestion");

    if (categoryFilter === "suggestions" && !isSuggestion) return false;
    if (categoryFilter === "general" && isSuggestion) return false;

    if (statusFilter === "unread" && item.is_read) return false;
    if (statusFilter === "read" && !item.is_read) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (item.name || "").toLowerCase().includes(q);
      const matchEmail = (item.email || "").toLowerCase().includes(q);
      const matchSubj = (item.subject || "").toLowerCase().includes(q);
      const matchMsg = (item.message || "").toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchSubj && !matchMsg) return false;
    }

    return true;
  });

  const unreadCount = visitorInquiries.filter(inq => !inq.is_read).length;
  const suggestionsCount = visitorInquiries.filter(inq => 
    (inq.subject || "").includes("[Suggestion]") || (inq.subject || "").toLowerCase().includes("suggestion")
  ).length;

  return (
    <div className="flex flex-col text-black">

      <div className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 md:py-10" {...swipeHandlers}>
        
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <AdminQuickMenu />
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">
                Contact &amp; Messages
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Manage visitor live chat messages, formal inquiries, and public channels
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/mails"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
            >
              <Send size={13} />
              <span>Mail &amp; WhatsApp Center →</span>
            </Link>

            <button
              onClick={() => router.push('/admin')}
              className="bg-white text-gray-700 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-100 transition font-medium text-xs cursor-pointer"
            >
              ← Dashboard
            </button>
          </div>
        </div>

        {/* TABS */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 mb-6 pb-2">
          <button
            onClick={() => setActiveTab("chat")}
            className={`px-4 py-2 font-bold text-xs rounded-xl flex items-center gap-2 transition cursor-pointer ${
              activeTab === "chat" 
                ? "bg-black text-white shadow-xs" 
                : "bg-white text-gray-600 hover:text-black border border-gray-200"
            }`}
          >
            <MessageCircle size={14} className={activeTab === "chat" ? "text-emerald-400" : "text-emerald-600"} />
            <span>Direct Chat Messages</span>
            {unreadChatCount > 0 && (
              <span className="bg-emerald-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black animate-pulse">
                {unreadChatCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("inbox")}
            className={`px-4 py-2 font-bold text-xs rounded-xl flex items-center gap-2 transition cursor-pointer ${
              activeTab === "inbox" 
                ? "bg-black text-white shadow-xs" 
                : "bg-white text-gray-600 hover:text-black border border-gray-200"
            }`}
          >
            <Inbox size={14} />
            <span>Inquiries</span>
            {unreadCount > 0 && (
              <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`px-4 py-2 font-bold text-xs rounded-xl flex items-center gap-2 transition cursor-pointer ${
              activeTab === "settings" 
                ? "bg-black text-white shadow-xs" 
                : "bg-white text-gray-600 hover:text-black border border-gray-200"
            }`}
          >
            <Settings size={14} />
            <span>Public Contact Settings</span>
          </button>
        </div>

        {/* TAB 1: DIRECT CHAT MESSAGES */}
        {activeTab === "chat" && (
          <div className="space-y-4">
            <div className="bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-2xs flex flex-col md:flex-row min-h-[580px]">
              {/* THREADS SIDEBAR */}
              <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-gray-200 flex flex-col bg-gray-50/50">
                <div className="p-3.5 border-b border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-xs uppercase tracking-wider text-gray-700">Visitor Threads</h3>
                      <p className="text-[11px] text-gray-400">{chatSessions.length} active sessions</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchChatMessages(true)}
                      disabled={loadingChat}
                      className="p-1.5 rounded-lg border border-gray-200 hover:bg-white text-gray-500 hover:text-black transition cursor-pointer"
                      title="Refresh chat messages"
                    >
                      <RefreshCw size={13} className={loadingChat ? "animate-spin" : ""} />
                    </button>
                  </div>

                  {/* ACTIVE / RESOLVED FILTER TABS */}
                  <div className="grid grid-cols-3 gap-1 bg-gray-200/70 p-1 rounded-xl text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setChatStatusFilter("all")}
                      className={`py-1 rounded-lg transition cursor-pointer text-center ${
                        chatStatusFilter === "all" ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black"
                      }`}
                    >
                      All ({threadCounts.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatStatusFilter("active")}
                      className={`py-1 rounded-lg transition cursor-pointer text-center ${
                        chatStatusFilter === "active" ? "bg-white text-emerald-700 shadow-2xs font-extrabold" : "text-gray-500 hover:text-black"
                      }`}
                    >
                      Active ({threadCounts.active})
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatStatusFilter("resolved")}
                      className={`py-1 rounded-lg transition cursor-pointer text-center ${
                        chatStatusFilter === "resolved" ? "bg-white text-gray-700 shadow-2xs" : "text-gray-500 hover:text-black"
                      }`}
                    >
                      Resolved ({threadCounts.resolved})
                    </button>
                  </div>

                  <div className="relative">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Filter conversations..."
                      value={chatSearchQuery}
                      onChange={(e) => setChatSearchQuery(e.target.value)}
                      className="w-full pl-7 pr-2.5 py-1 text-xs bg-white border border-gray-200 rounded-lg outline-none focus:border-black"
                    />
                  </div>
                </div>

                {/* THREAD LIST */}
                <div className="flex-1 overflow-y-auto divide-y divide-gray-100 max-h-[520px]">
                  {chatSessions.length === 0 ? (
                    <div className="p-8 text-center text-gray-400">
                      <MessageSquare size={24} className="mx-auto mb-2 text-gray-300" />
                      <p className="text-xs font-semibold">No chats found</p>
                      <p className="text-[11px] mt-1 text-gray-400">
                        {chatStatusFilter !== "all" 
                          ? `No ${chatStatusFilter} conversations right now.`
                          : "When visitors chat on the site, their live messages will appear here."}
                      </p>
                    </div>
                  ) : (
                    chatSessions.map((session) => {
                      const isActive = (activeSession?.sessionId === session.sessionId);
                      const isResolved = session.status === "resolved";
                      return (
                        <button
                          key={session.sessionId}
                          type="button"
                          onClick={() => {
                            setActiveSessionId(session.sessionId);
                            activeSessionIdRef.current = session.sessionId;
                          }}
                          className={`w-full text-left p-3.5 transition cursor-pointer flex flex-col gap-1.5 ${
                            isActive
                              ? "bg-white border-l-4 border-l-black shadow-2xs"
                              : "hover:bg-white/80"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-xs text-gray-900 truncate">
                                {session.senderName}
                              </span>
                              {isResolved && (
                                <span className="bg-gray-100 text-gray-500 text-[9px] px-1.5 py-0.2 rounded font-semibold shrink-0">
                                  Resolved
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-gray-400 shrink-0 font-medium">
                              {formatChatDateTime(session.lastMessageAt)}
                            </span>
                          </div>

                          {session.senderContact && (
                            <div className="flex items-center gap-1 text-[11px] text-blue-600 font-semibold truncate">
                              {session.senderContact.includes("@") ? <Mail size={10} /> : <Phone size={10} />}
                              <span className="truncate">{session.senderContact}</span>
                            </div>
                          )}

                          <p className="text-xs text-gray-500 truncate line-clamp-1">
                            {session.lastMessage}
                          </p>

                          <div className="flex items-center justify-between pt-0.5 text-[10px] text-gray-400">
                            <span>{session.messageCount} msgs</span>
                            {session.unreadCount > 0 && (
                              <span className="bg-emerald-500 text-white font-bold px-1.5 py-0.2 rounded-full text-[9px]">
                                {session.unreadCount} new
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* CONVERSATION & REPLY PANE */}
              <div className="flex-1 flex flex-col bg-white">
                {activeSession ? (
                  <>
                    {/* CONVERSATION HEADER */}
                    {(() => {
                      const matchedProfile = findMatchingProfile(
                        activeSession.senderName,
                        activeSession.senderContact
                      );
                      const profileHref = matchedProfile
                        ? `/profile/${matchedProfile.username || matchedProfile.id}`
                        : null;
                      const displayEmail = matchedProfile?.email || (activeSession.senderContact?.includes("@") ? activeSession.senderContact : null);
                      const displayPhone = matchedProfile?.phone || matchedProfile?.whatsapp_number || (activeSession.senderContact && !activeSession.senderContact.includes("@") ? activeSession.senderContact : null);

                      return (
                        <div className="p-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-white">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {/* CLICKABLE NAME + HOVER PROFILE CARD */}
                              <div className="relative group inline-flex items-center">
                                {profileHref ? (
                                  <Link
                                    href={profileHref}
                                    target="_blank"
                                    className="font-bold text-sm text-indigo-700 hover:text-indigo-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                    title="Click to open user profile"
                                  >
                                    <span>{matchedProfile.full_name || activeSession.senderName}</span>
                                    <ExternalLink size={12} className="opacity-70" />
                                  </Link>
                                ) : (
                                  <h3 className="font-bold text-sm text-gray-900 cursor-default inline-flex items-center gap-1">
                                    <span>{activeSession.senderName}</span>
                                  </h3>
                                )}

                                {/* HOVER PROFILE CARD */}
                                <div className="hidden group-hover:block absolute left-0 top-full pt-2 z-50 w-80">
                                  <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 p-4 text-xs space-y-3">
                                    {matchedProfile ? (
                                      <>
                                        <div className="flex items-center gap-3">
                                          {matchedProfile.avatar_url ? (
                                            <img
                                              src={matchedProfile.avatar_url}
                                              alt={matchedProfile.full_name || "User"}
                                              className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0"
                                            />
                                          ) : (
                                            <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center text-sm shrink-0">
                                              {(matchedProfile.full_name || matchedProfile.username || "U")[0].toUpperCase()}
                                            </div>
                                          )}
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                              <span className="font-extrabold text-gray-900 truncate">
                                                {matchedProfile.full_name || matchedProfile.username}
                                              </span>
                                              <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold shrink-0">
                                                Registered
                                              </span>
                                            </div>
                                            {matchedProfile.username && (
                                              <span className="text-[11px] text-gray-500 font-mono block truncate">
                                                @{matchedProfile.username}
                                              </span>
                                            )}
                                            {(matchedProfile.profession || matchedProfile.role) && (
                                              <span className="text-[11px] text-gray-600 block truncate">
                                                {matchedProfile.profession || matchedProfile.role}
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {matchedProfile.badge_tier && (
                                            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold capitalize">
                                              {matchedProfile.badge_tier} Tier
                                            </span>
                                          )}
                                          {typeof matchedProfile.completion_percentage === "number" && (
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                              {matchedProfile.completion_percentage}% Complete
                                            </span>
                                          )}
                                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                            matchedProfile.email_verified ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"
                                          }`}>
                                            {matchedProfile.email_verified ? "Email ✓" : "Email Unverified"}
                                          </span>
                                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                            matchedProfile.phone_verified ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"
                                          }`}>
                                            {matchedProfile.phone_verified ? "Phone ✓" : "Phone Unverified"}
                                          </span>
                                        </div>

                                        <div className="bg-slate-50 rounded-xl p-2.5 space-y-1 text-[11px] text-gray-700 border border-slate-100">
                                          {displayEmail && (
                                            <div className="truncate"><span className="text-gray-400">Email:</span> {displayEmail}</div>
                                          )}
                                          {displayPhone && (
                                            <div className="truncate"><span className="text-gray-400">Phone:</span> {displayPhone}</div>
                                          )}
                                          {matchedProfile.created_at && (
                                            <div>
                                              <span className="text-gray-400">Joined:</span>{" "}
                                              {new Date(matchedProfile.created_at).toLocaleDateString("en-GB", {
                                                day: "numeric",
                                                month: "short",
                                                year: "numeric",
                                              })}
                                            </div>
                                          )}
                                        </div>

                                        {profileHref && (
                                          <Link
                                            href={profileHref}
                                            target="_blank"
                                            className="w-full py-2 px-3 bg-black hover:bg-gray-800 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5"
                                          >
                                            <span>Open Full Profile</span>
                                            <ExternalLink size={12} />
                                          </Link>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        <div className="flex items-center gap-2.5">
                                          <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-600 font-bold flex items-center justify-center shrink-0">
                                            <User size={16} />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="font-extrabold text-gray-900 truncate">
                                              {activeSession.senderName}
                                            </div>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 inline-block mt-0.5">
                                              Unregistered Visitor
                                            </span>
                                          </div>
                                        </div>

                                        <div className="bg-slate-50 rounded-xl p-2.5 space-y-1 text-[11px] text-gray-700 border border-slate-100">
                                          <div>
                                            <span className="text-gray-400">Contact:</span>{" "}
                                            {activeSession.senderContact || "Not provided yet"}
                                          </div>
                                          <div>
                                            <span className="text-gray-400">Messages:</span>{" "}
                                            {activeSession.messages.length}
                                          </div>
                                          {activeSession.lastMessageAt && (
                                            <div>
                                              <span className="text-gray-400">Last Active:</span>{" "}
                                              {formatChatDateTime(activeSession.lastMessageAt)}
                                            </div>
                                          )}
                                        </div>

                                        <p className="text-[10px] text-gray-500 leading-relaxed">
                                          No registered Ti2A profile matched this name/contact. You can use the &quot;Register Free Profile&quot; quick reply below.
                                        </p>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {matchedProfile && (
                                <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  Registered User
                                </span>
                              )}

                              {activeSession.senderContact ? (
                                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  Verified Lead
                                </span>
                              ) : (
                                <span className="bg-gray-100 text-gray-600 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                                  Anonymous Visitor
                                </span>
                              )}
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                activeSession.status === "resolved" 
                                  ? "bg-gray-100 text-gray-600 border-gray-200" 
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                              }`}>
                                {activeSession.status === "resolved" ? "Resolved" : "Active Thread"}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                              {activeSession.senderContact && (
                                <span className="text-gray-700 font-medium">Contact: {activeSession.senderContact}</span>
                              )}
                              {activeSession.lastMessageAt && (
                                <span>Last message: <strong className="text-gray-600 font-semibold">{formatChatDateTime(activeSession.lastMessageAt)}</strong></span>
                              )}
                              <span className="font-mono text-[10px] text-gray-400">ID: {activeSession.sessionId.slice(0, 10)}</span>
                            </div>
                          </div>

                      {/* QUICK ACTION BUTTONS */}
                      <div className="flex items-center gap-1.5">
                        {/* Toggle Resolved */}
                        <button
                          type="button"
                          onClick={() => toggleThreadResolveStatus(activeSession.sessionId, activeSession.status)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                            activeSession.status === "resolved"
                              ? "bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-300"
                              : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                          }`}
                          title="Toggle resolved state"
                        >
                          <CheckCircle2 size={13} />
                          <span>{activeSession.status === "resolved" ? "Reopen Thread" : "Mark Resolved ✓"}</span>
                        </button>

                        {/* WhatsApp Button */}
                        {activeSession.senderContact && !activeSession.senderContact.includes("@") && (
                          <a
                            href={`https://wa.me/${activeSession.senderContact.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
                          >
                            <MessageCircle size={12} />
                            <span>WhatsApp</span>
                          </a>
                        )}

                        {/* Email Button */}
                        {activeSession.senderContact && activeSession.senderContact.includes("@") && (
                          <a
                            href={`mailto:${activeSession.senderContact}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition border border-blue-200"
                          >
                            <Mail size={12} />
                            <span>Email</span>
                          </a>
                        )}

                        {/* Delete Thread */}
                        <button
                          type="button"
                          onClick={() => handleDeleteChatSession(activeSession.sessionId)}
                          className="p-1.5 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 border border-gray-200 transition cursor-pointer"
                          title="Delete this chat thread"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                      );
                    })()}

                    {/* MESSAGES THREAD */}
                    <div className="flex-1 p-4 md:p-6 space-y-3.5 overflow-y-auto max-h-[420px] bg-gray-50/40">
                      {activeSession.messages.map((msg) => {
                        const isAdmin = msg.sender === "admin";
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isAdmin ? "items-end" : "items-start"}`}
                          >
                            <div className="flex items-center gap-1.5 mb-1 px-1">
                              <span className="text-[10px] font-bold text-gray-500">
                                {isAdmin ? "Admin Ti2A" : (msg.sender_name || activeSession.senderName)}
                              </span>
                              <span className="text-[9px] text-gray-400 font-medium">
                                {formatChatDateTime(msg.created_at)}
                              </span>
                            </div>
                            <div
                              className={`p-3.5 rounded-2xl text-xs sm:text-sm max-w-[85%] whitespace-pre-wrap leading-relaxed shadow-2xs ${
                                isAdmin
                                  ? "bg-black text-white rounded-tr-xs"
                                  : "bg-white text-gray-900 border border-gray-200 rounded-tl-xs"
                              }`}
                            >
                              {msg.message && <p>{msg.message}</p>}

                              {/* Screenshot Attachment Viewer */}
                              {msg.image_url && (
                                <div 
                                  onClick={() => setActiveAdminLightboxImg(msg.image_url || null)}
                                  className="mt-2 rounded-xl overflow-hidden border border-gray-300 bg-black/5 cursor-pointer hover:opacity-90 transition max-w-sm"
                                >
                                  <img 
                                    src={msg.image_url} 
                                    alt="Screenshot attached by visitor"
                                    className="max-h-52 w-full object-cover" 
                                  />
                                  <div className="p-1.5 bg-black/80 text-white text-[10px] font-bold text-center flex items-center justify-center gap-1">
                                    <ExternalLink size={11} />
                                    <span>Click to view full screenshot</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* ADMIN REPLY BOX */}
                    <form onSubmit={handleSendAdminReply} className="p-3.5 border-t border-gray-200 bg-white">
                      {/* CANNED QUICK REPLIES BAR */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-2 text-[11px] border-b border-gray-100">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                          <Lightbulb size={12} className="text-amber-500" />
                          1-Click Replies:
                        </span>
                        {getCannedReplies(activeSession.senderName).map((c, cIdx) => (
                          <button
                            key={cIdx}
                            type="button"
                            onClick={() => setReplyText(c.text)}
                            className="px-2.5 py-1 bg-gray-100 hover:bg-black hover:text-white rounded-lg text-gray-700 font-semibold transition shrink-0 cursor-pointer shadow-2xs"
                            title={c.text}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-end gap-2">
                        <textarea
                          rows={2}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={`Reply directly to ${activeSession.senderName} as Admin Ti2A...`}
                          className="flex-1 p-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm outline-none focus:border-black bg-gray-50 resize-none"
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                              e.preventDefault();
                              handleSendAdminReply(e);
                            }
                          }}
                        />
                        <button
                          type="submit"
                          disabled={sendingReply || !replyText.trim()}
                          className="bg-black hover:bg-gray-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-40 cursor-pointer flex items-center gap-1.5 shrink-0 h-10"
                        >
                          {sendingReply ? (
                            <RefreshCw size={13} className="animate-spin" />
                          ) : (
                            <Send size={13} />
                          )}
                          <span>Send</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1 px-1">
                        <span>Visitor will see this reply live when they open their chat bubble.</span>
                        <span>Press Ctrl+Enter to send</span>
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
                    <MessageSquare size={36} className="text-gray-300 mb-2" />
                    <p className="text-sm font-bold text-gray-700">No Thread Selected</p>
                    <p className="text-xs text-gray-400 mt-1">Select a visitor conversation on the left to read and reply.</p>
                  </div>
                )}
              </div>
            </div>

            {/* ADMIN LIGHTBOX MODAL */}
            {activeAdminLightboxImg && (
              <div 
                onClick={() => setActiveAdminLightboxImg(null)}
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs animate-in fade-in duration-200"
              >
                <div className="relative max-w-4xl max-h-[90vh] bg-black rounded-2xl overflow-hidden p-2 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => setActiveAdminLightboxImg(null)}
                    className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-white hover:text-black transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                  <img 
                    src={activeAdminLightboxImg} 
                    alt="Screenshot full size" 
                    className="max-h-[85vh] max-w-full object-contain rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INQUIRIES */}
        {activeTab === "inbox" && (
          <div className="space-y-4">
            {/* TOOLBAR */}
            <div className="bg-white border border-gray-200 rounded-2xl p-3.5 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full sm:max-w-xs">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search name, email, or message..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-black transition"
                />
              </div>

              {/* CATEGORY & STATUS FILTERS */}
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs">
                  <button
                    onClick={() => setCategoryFilter("all")}
                    className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                      categoryFilter === "all" ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black"
                    }`}
                  >
                    All ({visitorInquiries.length})
                  </button>
                  <button
                    onClick={() => setCategoryFilter("suggestions")}
                    className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                      categoryFilter === "suggestions" ? "bg-amber-500 text-white shadow-2xs" : "text-amber-700 hover:bg-amber-50"
                    }`}
                  >
                    <Lightbulb size={12} />
                    <span>Suggestions ({suggestionsCount})</span>
                  </button>
                  <button
                    onClick={() => setCategoryFilter("general")}
                    className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                      categoryFilter === "general" ? "bg-white text-black shadow-2xs" : "text-gray-500 hover:text-black"
                    }`}
                  >
                    General
                  </button>
                </div>

                <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs">
                  <button
                    onClick={() => setStatusFilter("all")}
                    className={`px-2 py-1 rounded-lg font-bold transition cursor-pointer ${
                      statusFilter === "all" ? "bg-white text-black shadow-2xs" : "text-gray-500"
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setStatusFilter("unread")}
                    className={`px-2 py-1 rounded-lg font-bold transition cursor-pointer ${
                      statusFilter === "unread" ? "bg-white text-black shadow-2xs" : "text-gray-500"
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                  <button
                    onClick={() => setStatusFilter("read")}
                    className={`px-2 py-1 rounded-lg font-bold transition cursor-pointer ${
                      statusFilter === "read" ? "bg-white text-black shadow-2xs" : "text-gray-500"
                    }`}
                  >
                    Read
                  </button>
                </div>

                <button
                  onClick={fetchInquiries}
                  disabled={loadingInquiries}
                  className="p-1.5 text-gray-500 hover:text-black border border-gray-200 rounded-xl hover:bg-gray-50 transition cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw size={14} className={loadingInquiries ? "animate-spin" : ""} />
                </button>
              </div>
            </div>

            {/* LIST */}
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
              {filteredInquiries.length === 0 ? (
                <div className="p-12 text-center text-gray-400">
                  <Inbox size={36} className="mx-auto mb-2 text-gray-300" />
                  <p className="font-bold text-gray-700 text-sm">No Messages Found</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {categoryFilter === "suggestions" 
                      ? "No community suggestions received yet."
                      : "Messages submitted via the public contact form appear here."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredInquiries.map((inq) => {
                    const isSuggestion = 
                      (inq.subject || "").includes("[Suggestion]") || 
                      (inq.subject || "").toLowerCase().includes("suggestion");

                    const dateStr = new Date(inq.created_at).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    });

                    return (
                      <div
                        key={inq.id}
                        onClick={() => setSelectedItem(inq)}
                        className={`flex items-center justify-between p-3.5 sm:px-5 hover:bg-gray-50 transition cursor-pointer gap-3 text-xs ${
                          inq.is_read ? "bg-white text-gray-600" : "bg-blue-50/40 text-gray-900 font-semibold"
                        }`}
                      >
                        {/* LEFT: SENDER & STATUS */}
                        <div className="flex items-center gap-3 min-w-0 sm:w-1/3 shrink-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${
                            inq.is_read ? "bg-gray-300" : "bg-blue-600 animate-pulse"
                          }`}></span>
                          <div className="truncate">
                            <span className="font-extrabold text-sm text-gray-900 block truncate">{inq.name}</span>
                            <span className="text-xs text-gray-400 font-normal truncate block">{inq.email}</span>
                          </div>
                        </div>

                        {/* MIDDLE: BADGE + SUBJECT & SNIPPET */}
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          {isSuggestion ? (
                            <span className="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                              <Lightbulb size={10} />
                              <span>Suggestion</span>
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 border border-gray-200">
                              Inquiry
                            </span>
                          )}

                          <span className="truncate text-gray-800 font-bold mr-1">
                            {inq.subject?.replace("[Suggestion]", "").trim() || "General"}
                          </span>
                          <span className="truncate text-gray-400 font-normal hidden md:inline">
                            — {inq.message?.replace(/[\r\n]+/g, " ").slice(0, 70)}...
                          </span>
                        </div>

                        {/* RIGHT: DATE & CHEVRON */}
                        <div className="flex items-center gap-3 shrink-0 text-right">
                          <span className="text-[11px] text-gray-400 whitespace-nowrap">{dateStr}</span>
                          <ChevronRight size={14} className="text-gray-300" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ORIGINAL COMPLETE CONTACT SETTINGS */}
        {activeTab === "settings" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* DIRECT CONTACT */}
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-2xs space-y-4">
                <h3 className="font-extrabold text-base text-gray-900 border-b pb-2">Direct Contact Details</h3>
                <LockedField label="Contact Email" type="email" fieldKey="email" value={settings.email} onChange={(val: string) => setSettings({...settings, email: val})} />
                <LockedField label="Contact Phone" type="text" fieldKey="phone" value={settings.phone} onChange={(val: string) => setSettings({...settings, phone: val})} />
                <LockedField label="Direct WhatsApp Number" type="text" fieldKey="whatsapp" value={settings.whatsapp} onChange={(val: string) => setSettings({...settings, whatsapp: val})} />
                <LockedField label="Contact Address" isTextarea={true} fieldKey="contact_address" value={settings.contact_address} onChange={(val: string) => setSettings({...settings, contact_address: val})} />
              </div>

              {/* SOCIAL / PUBLIC CHANNELS */}
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b pb-2">
                  <h3 className="font-extrabold text-base text-gray-900">Social Channels &amp; Community</h3>
                </div>

                <MultiChannelManager
                  label="WhatsApp Channels"
                  fieldKey="whatsapp_channel_url"
                  value={settings.whatsapp_channel_url}
                  defaultFallback={DEFAULT_WHATSAPP_CHANNELS}
                  onChange={(val: string) => setSettings({ ...settings, whatsapp_channel_url: val })}
                  badgeText="Channels"
                  icon={<MessageCircle size={17} className="text-emerald-600" />}
                />

                <MultiChannelManager
                  label="Telegram Channels"
                  fieldKey="website_url"
                  value={settings.website_url}
                  defaultFallback={DEFAULT_TELEGRAM_CHANNELS}
                  onChange={(val: string) => setSettings({ ...settings, website_url: val })}
                  badgeText="Channels"
                  icon={<Send size={17} className="text-blue-500" />}
                />

                <LockedField label="Instagram URL" type="url" fieldKey="instagram" value={settings.instagram} onChange={(val: string) => setSettings({...settings, instagram: val})} />
                <LockedField label="LinkedIn URL" type="url" fieldKey="linkedin" value={settings.linkedin} onChange={(val: string) => setSettings({...settings, linkedin: val})} />
                <LockedField label="Twitter / X URL" type="url" fieldKey="twitter" value={settings.twitter} onChange={(val: string) => setSettings({...settings, twitter: val})} />
                <LockedField label="Facebook URL" type="url" fieldKey="facebook" value={settings.facebook} onChange={(val: string) => setSettings({...settings, facebook: val})} />
              </div>
            </div>

            {/* LOGO */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-2xs">
              <h3 className="font-extrabold text-base text-gray-900 border-b pb-2 mb-4">Site Logo</h3>
              <div className="flex items-center gap-6">
                <div className="w-24 h-24 bg-gray-100 rounded-xl flex items-center justify-center border border-gray-200 overflow-hidden relative group">
                  {settings.logo_url ? (
                    <img src={settings.logo_url} alt="Logo" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-gray-400">No Logo</span>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="cursor-pointer inline-flex items-center gap-2 bg-white border border-gray-300 px-4 py-2 rounded-xl text-xs font-bold hover:bg-gray-50 transition shadow-xs">
                    <UploadCloud size={16} />
                    <span>{uploadingLogo ? "Uploading..." : "Upload Logo"}</span>
                    <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} disabled={uploadingLogo} />
                  </label>
                  <p className="text-xs text-gray-400">Max size 2MB. Recommended: PNG or SVG.</p>
                </div>
              </div>
            </div>

            {/* ABOUT US TEXT */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-2xs space-y-4">
              <h3 className="font-extrabold text-base text-gray-900 border-b pb-2">About &amp; Mission Statements</h3>
              <LockedField label="About Ti2A" isTextarea={true} fieldKey="about_us" value={settings.about_us} onChange={(val: string) => setSettings({...settings, about_us: val})} />
              <LockedField label="Our History" isTextarea={true} fieldKey="about_history" value={settings.about_history} onChange={(val: string) => setSettings({...settings, about_history: val})} />
              <LockedField label="Our Mission" isTextarea={true} fieldKey="about_mission" value={settings.about_mission} onChange={(val: string) => setSettings({...settings, about_mission: val})} />
            </div>
          </div>
        )}

      </div>

      {/* READING MODAL */}
      {selectedItem && (
        <div 
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-gray-200 w-full max-w-xl p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-150 my-auto"
          >
            {/* MODAL HEADER */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-extrabold text-gray-900">{selectedItem.name}</h3>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                    selectedItem.is_read ? "bg-gray-100 text-gray-600" : "bg-blue-100 text-blue-800"
                  }`}>
                    {selectedItem.is_read ? "Read" : "Unread"}
                  </span>
                  {(selectedItem.subject?.includes("[Suggestion]") || selectedItem.subject?.toLowerCase().includes("suggestion")) && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-amber-100 text-amber-800 flex items-center gap-1">
                      <Lightbulb size={10} />
                      <span>Suggestion</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 font-mono">&lt;{selectedItem.email}&gt;</p>
              </div>

              <button
                onClick={() => setSelectedItem(null)}
                className="text-gray-400 hover:text-black p-1 transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* METADATA */}
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-500 uppercase tracking-wider">Subject:</span>
                <span className="font-extrabold text-gray-900">{selectedItem.subject || "General Inquiry"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-500 uppercase tracking-wider">Date Sent:</span>
                <span className="text-gray-700">
                  {new Date(selectedItem.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
                </span>
              </div>
              {selectedItem.phone && (
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-500 uppercase tracking-wider">Phone:</span>
                  <a href={`tel:${selectedItem.phone}`} className="text-blue-600 font-bold hover:underline">
                    {selectedItem.phone}
                  </a>
                </div>
              )}
            </div>

            {/* FULL MESSAGE BODY */}
            <div>
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Message Content:</div>
              <div className="bg-white border border-gray-200 rounded-2xl p-4 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                {selectedItem.message}
              </div>
            </div>

            {/* ACTIONS */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <div className="flex items-center gap-2">
                <a
                  href={`mailto:${selectedItem.email}?subject=Re: ${encodeURIComponent(selectedItem.subject || "Ti2A Inquiry")}`}
                  className="bg-black hover:bg-gray-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Mail size={14} />
                  <span>Reply via Email</span>
                </a>

                {selectedItem.phone && (
                  <a
                    href={`https://wa.me/${selectedItem.phone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow-xs"
                  >
                    <MessageCircle size={14} />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => toggleReadStatus(selectedItem.id, selectedItem.is_read, e)}
                  className="text-xs font-bold text-gray-600 hover:text-black border border-gray-200 px-3 py-2 rounded-xl transition cursor-pointer"
                >
                  {selectedItem.is_read ? "Mark Unread" : "Mark Read"}
                </button>

                <button
                  onClick={(e) => deleteInquiry(selectedItem.id, e)}
                  className="p-2 text-gray-400 hover:text-red-600 rounded-xl transition cursor-pointer"
                  title="Delete message"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
