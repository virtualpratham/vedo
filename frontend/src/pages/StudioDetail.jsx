import React from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { ArrowLeft, MapPin, MicrophoneStage, ArrowRight, User, Phone } from "@phosphor-icons/react";
import { useAuth } from "../lib/AuthContext";
import SlotManager from "../components/SlotManager";
import BrandLogo from "../components/BrandLogo";

function loginWithGoogle() {
  const redirectUrl = window.location.origin + "/dashboard";
  window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
}

export default function StudioDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: studio, isLoading } = useQuery({ queryKey: ["studio", id], queryFn: async () => (await api.get(`/studios/${id}`)).data });

  if (isLoading) return <div className="min-h-screen bg-[#05050A] flex items-center justify-center"><div className="w-10 h-10 rounded-full border-2 border-white/10 border-t-[#E11D48] animate-spin" /></div>;
  if (!studio) return <div className="min-h-screen bg-[#05050A] text-white flex items-center justify-center">Studio not found</div>;

  return (
    <div className="min-h-screen bg-[#05050A] text-white">
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-black/40 border-b border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 h-16 flex items-center justify-between">
          <Link to="/" data-testid="brand-link" className="flex items-center gap-2">
            <BrandLogo size="md" />
          </Link>
          <button data-testid="studio-apply-btn" onClick={() => user ? navigate("/apply") : loginWithGoogle()} className="text-sm bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2 rounded-md font-semibold transition-colors flex items-center gap-2">
            Book this studio <ArrowRight weight="bold" size={14} />
          </button>
        </div>
      </nav>

      <section className="relative pt-16">
        <div className="relative h-[60vh] overflow-hidden grain">
          {studio.image_url ? (
            <img src={studio.image_url} alt={studio.name} className="w-full h-full object-cover opacity-60" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0F0F14] to-[#1A0510]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#05050A] via-[#05050A]/60 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 max-w-[1400px] mx-auto px-6 lg:px-12 pb-12">
            <button onClick={() => navigate("/#studios")} className="text-zinc-400 hover:text-white flex items-center gap-2 mb-4 text-sm">
              <ArrowLeft size={16} /> All studios
            </button>
            <div className="flex items-center gap-2 text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">
              <MapPin size={14} weight="fill" /> {studio.location}
            </div>
            <h1 className="font-display font-black text-5xl sm:text-7xl tracking-tighter">{studio.name}</h1>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 grid lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2 space-y-10">
            <div>
              <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">About this studio</div>
              <p className="text-lg text-zinc-300 leading-relaxed">{studio.description || "A full-service recording studio — tracking, mixing, mastering, and production."}</p>
            </div>

            <div>
              <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">Services offered</div>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { id: "recording", name: "Recording", desc: "Live tracking, vocals, instruments" },
                  { id: "mixing", name: "Mixing", desc: "Analog & hybrid mixing" },
                  { id: "mastering", name: "Mastering", desc: "Streaming-ready loudness" },
                  { id: "full-production", name: "Full Production", desc: "End-to-end from beats to master" },
                  { id: "lyrics", name: "Lyrics", desc: "Original songwriting in your voice" },
                  { id: "composition", name: "Composition", desc: "Melody, chords & full arrangement" },
                  { id: "film-production", name: "Film Production", desc: "Script, shoot & final cut" },
                  { id: "music-video", name: "Music Videos", desc: "Concept, shoot & edit" },
                  { id: "podcast", name: "Podcast", desc: "Recording, editing & delivery" },
                ].map((s) => {
                  const rate = studio.service_rates?.[s.id];
                  return (
                    <div key={s.id} className="border border-white/10 rounded-lg p-4 bg-[#0F0F14] hover:border-[#E11D48]/50 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-display font-bold">{s.name}</div>
                        <div className="text-xs font-mono-jb text-[#E11D48]">{rate != null ? `₹${rate.toLocaleString()}` : "—"}</div>
                      </div>
                      <div className="text-xs text-zinc-500">{s.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">Availability</div>
              <p className="text-sm text-zinc-500 mb-4">{user?.role === "artist" || !user ? "Green slots are available — click Book to reserve." : "Slots posted by the studio. Green = open, Blue = already booked, Red = closed."}</p>
              <SlotManager
                studioId={studio.studio_id}
                canEdit={false}
                onBookSlot={(slot) => {
                  if (!user) { loginWithGoogle(); return; }
                  const params = new URLSearchParams({
                    studio_id: studio.studio_id,
                    slot_id: slot.slot_id,
                    date: slot.date,
                    start: slot.start_time,
                    end: slot.end_time,
                  });
                  navigate(`/apply?${params.toString()}`);
                }}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
              <MicrophoneStage size={28} weight="duotone" className="text-[#E11D48] mb-3" />
              <div className="font-display font-bold text-xl mb-1">Ready to record?</div>
              <p className="text-sm text-zinc-500 mb-4">Apply, pay 50% to lock your slot, and start working with our engineers within 48 hours.</p>
              <button data-testid="sidebar-apply-btn" onClick={() => user ? navigate("/apply") : loginWithGoogle()} className="w-full bg-[#E11D48] hover:bg-[#F43F5E] py-3 rounded-md font-semibold flex items-center justify-center gap-2 active:scale-95">
                Start a project <ArrowRight weight="bold" size={14} />
              </button>
            </div>
            <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14] text-sm text-zinc-400 space-y-2">
              <div className="flex justify-between"><span>Location</span><span className="text-white">{studio.location}</span></div>
              <div className="flex justify-between"><span>Payment</span><span className="text-white">50% + 50%</span></div>
              <div className="flex justify-between"><span>Delivery</span><span className="text-white">WAV master</span></div>
            </div>

            {(studio.md_name || studio.md_phone) && (
              <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]" data-testid="studio-md-card">
                <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Studio contact</div>
                {studio.md_name && (
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-[#E11D48]/15 flex items-center justify-center text-[#E11D48]">
                      <User size={18} weight="fill" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base truncate">{studio.md_name}</div>
                      <div className="text-[10px] uppercase tracking-widest text-zinc-500">Managing Director</div>
                    </div>
                  </div>
                )}
                {studio.md_phone && (
                  <a href={`tel:${studio.md_phone.replace(/\s+/g, "")}`} className="flex items-center gap-2 text-sm text-zinc-300 hover:text-[#E11D48] transition-colors font-mono-jb" data-testid="studio-md-phone">
                    <Phone size={14} weight="fill" className="text-[#E11D48]" />
                    {studio.md_phone}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
