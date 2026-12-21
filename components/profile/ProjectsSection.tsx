"use client";

import React, { useState } from "react";
import { FolderKanban, Plus, Pencil, Trash2, MapPin, Calendar, ExternalLink, Upload, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

export interface ProjectEntry {
  id?: string;
  user_id?: string;
  title: string;
  typology?: string;
  status?: string;
  area?: string;
  location?: string;
  year?: string;
  role?: string;
  description?: string;
  project_url?: string;
  image_urls?: string[];
}

interface ProjectsSectionProps {
  userId: string;
  isOwner: boolean;
  projects: ProjectEntry[];
  onProjectsChange: (newProjects: ProjectEntry[]) => void;
}

const TYPOLOGIES = [
  "Residential",
  "Commercial / Office",
  "Hospitality / Resort",
  "Institutional / Campus",
  "Interior Design",
  "Urban Design / Masterplan",
  "Landscape Architecture",
  "Conservation / Heritage",
  "Competition / Concept",
  "Other",
];

export default function ProjectsSection({
  userId,
  isOwner,
  projects,
  onProjectsChange,
}: ProjectsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [typology, setTypology] = useState("Residential");
  const [status, setStatus] = useState("Completed");
  const [area, setArea] = useState("");
  const [location, setLocation] = useState("");
  const [year, setYear] = useState("");
  const [role, setRole] = useState("");
  const [description, setDescription] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);

  const resetForm = () => {
    setTitle("");
    setTypology("Residential");
    setStatus("Completed");
    setArea("");
    setLocation("");
    setYear("");
    setRole("");
    setDescription("");
    setProjectUrl("");
    setImageUrls([]);
    setEditingId(null);
  };

  const openAddModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (entry: ProjectEntry) => {
    setEditingId(entry.id || null);
    setTitle(entry.title || "");
    setTypology(entry.typology || "Residential");
    setStatus(entry.status || "Completed");
    setArea(entry.area || "");
    setLocation(entry.location || "");
    setYear(entry.year || "");
    setRole(entry.role || "");
    setDescription(entry.description || "");
    setProjectUrl(entry.project_url || "");
    setImageUrls(Array.isArray(entry.image_urls) ? entry.image_urls : []);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imageUrls.length >= 2) {
      alert("You can upload up to 2 images per project.");
      e.target.value = "";
      return;
    }
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file (JPG, PNG, WebP).");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be under 5 MB.");
      e.target.value = "";
      return;
    }

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "/project-images");
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      setImageUrls((prev) => [...prev, data.url]);
    } catch (err: any) {
      alert(err.message || "Failed to upload image.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert("Project Title is required.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        user_id: userId,
        title: title.trim(),
        typology,
        status,
        area: area.trim() || null,
        location: location.trim() || null,
        year: year.trim() || null,
        role: role.trim() || null,
        description: description.trim() || null,
        project_url: projectUrl.trim() || null,
        image_urls: imageUrls,
      };

      if (editingId) {
        const { error } = await supabase
          .from("profile_projects")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        onProjectsChange(
          projects.map((p) => (p.id === editingId ? { ...p, ...payload } : p))
        );
      } else {
        const { data, error } = await supabase
          .from("profile_projects")
          .insert(payload)
          .select()
          .single();
        if (error) throw error;
        onProjectsChange([data || { ...payload, id: `temp-${Date.now()}` }, ...projects]);
      }

      setModalOpen(false);
      resetForm();
    } catch (err: any) {
      console.error("Error saving project:", err);
      alert(err.message || "Failed to save project.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id?: string) => {
    if (!id) return;
    if (!confirm("Delete this project?")) return;
    try {
      const { error } = await supabase.from("profile_projects").delete().eq("id", id);
      if (error) throw error;
      onProjectsChange(projects.filter((p) => p.id !== id));
    } catch (err: any) {
      alert(err.message || "Failed to delete project.");
    }
  };

  return (
    <div className="border border-gray-200 rounded-2xl p-6 bg-white shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Projects &amp; Freelance Works</h2>
          <p className="text-xs text-gray-500 mt-1">
            Independent architectural projects, freelance commissions, and design works
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={openAddModal}
            className="flex items-center gap-2 bg-black hover:bg-gray-800 text-white px-4 py-2 rounded-xl font-semibold transition text-xs shadow-sm self-start sm:self-auto cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Project</span>
          </button>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200/80 rounded-2xl p-8 text-center">
          <FolderKanban size={36} className="mx-auto text-gray-400 mb-2.5" />
          <h3 className="text-sm font-bold text-gray-800">No Projects Added Yet</h3>
          <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
            Freelance architects and designers can showcase independent commissions, competitions, and built works here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((proj) => (
            <div
              key={proj.id || proj.title}
              className="bg-gray-50 rounded-2xl p-4 border border-gray-200 flex items-start justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h3 className="font-bold text-sm text-black">{proj.title}</h3>
                  {proj.typology && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-gray-300 text-gray-700">
                      {proj.typology}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mb-1.5">
                  {proj.role && <span className="font-semibold text-gray-700">{proj.role}</span>}
                  {proj.location && (
                    <span className="flex items-center gap-1">
                      <MapPin size={11} />
                      {proj.location}
                    </span>
                  )}
                  {proj.year && (
                    <span className="flex items-center gap-1">
                      <Calendar size={11} />
                      {proj.year}
                    </span>
                  )}
                </div>
                {proj.description && (
                  <p className="text-xs text-gray-600 leading-relaxed">{proj.description}</p>
                )}
                {proj.image_urls && proj.image_urls.length > 0 && (
                  <div className="flex gap-2 mt-2.5">
                    {proj.image_urls.slice(0, 2).map((imgUrl, idx) => (
                      <a
                        key={idx}
                        href={imgUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-20 h-16 rounded-xl overflow-hidden border border-gray-200 bg-white shrink-0"
                      >
                        <img src={imgUrl} alt={`${proj.title} ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                {proj.project_url && (
                  <a
                    href={proj.project_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-black hover:underline mt-2"
                  >
                    <span>View Project</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>

              {isOwner && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(proj)}
                    className="p-1.5 text-gray-500 hover:text-black hover:bg-white rounded-lg transition cursor-pointer"
                    title="Edit Project"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(proj.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                    title="Delete Project"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* MODAL: ADD / EDIT PROJECT */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-xl w-full shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-gray-900 mb-1">
              {editingId ? "Edit Project" : "Add Architectural Project"}
            </h3>
            <p className="text-xs text-gray-500 mb-6">
              Showcase your freelance or independent architectural work.
            </p>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                  Project Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Courtyard Residence in ECR"
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                    Typology
                  </label>
                  <select
                    value={typology}
                    onChange={(e) => setTypology(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                  >
                    {TYPOLOGIES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                    Year
                  </label>
                  <input
                    type="text"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="e.g. 2024"
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                    Your Role
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Lead Freelance Architect"
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                    Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Chennai"
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                  Project Link / Behance / Drive URL
                </label>
                <input
                  type="url"
                  value={projectUrl}
                  onChange={(e) => setProjectUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                  >
                    <option value="Completed">Completed</option>
                    <option value="Ongoing">Ongoing / Under Construction</option>
                    <option value="Concept / Competition">Concept / Competition</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                    Area <span className="text-gray-400 font-normal lowercase">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. 2,400 sq.ft."
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                  Project Images (Up to 2)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {imageUrls.map((url, idx) => (
                    <div key={idx} className="relative w-20 h-16 rounded-xl overflow-hidden border border-gray-300">
                      <img src={url} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImageUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                  {imageUrls.length < 2 && (
                    <label className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-700 cursor-pointer">
                      <Upload size={13} />
                      <span>{uploadingImage ? "Uploading..." : "Add Image"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase text-gray-500 mb-1 block">
                  Brief Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Area, scope of work, design concept..."
                  className="w-full border border-gray-300 rounded-xl p-3 text-sm bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 text-sm font-semibold text-gray-600 hover:text-black cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-black hover:bg-gray-800 text-white px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingId ? "Update Project" : "Save Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
