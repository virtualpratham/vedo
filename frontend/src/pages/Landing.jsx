import React from "react";
import { Link, useNavigate } from "react-router-dom";
import Marquee from "react-fast-marquee";
import { MicrophoneStage, WaveSquare, Headphones, ArrowRight, Play, MusicNotes, SlidersHorizontal, GoogleLogo, PaperPlaneTilt, CurrencyInr, Users, CheckCircle, PenNib, PianoKeys, InstagramLogo, YoutubeLogo, SpotifyLogo, LinkSimple, FilmSlate, VideoCamera, Microphone, MapPin, Phone } from "@phosphor-icons/react";
import { useAuth } from "../lib/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "../lib/api";
import { toast } from "sonner";
import ThemeToggle from "../components/ThemeToggle";
import BrandLogo from "../components/BrandLogo";

// Small helper — guess a platform icon from a URL so links look nice
function platformIconFor(url = "") {
  const u = String(url).toLowerCase();
  if (u.includes("youtu")) return { Icon: YoutubeLogo, color: "text-red-500" };
  if (u.includes("spotify")) return { Icon: SpotifyLogo, color: "text-emerald-400" };
  if (u.includes("instagram")) return { Icon: InstagramLogo, color: "text-pink-400" };
  return { Icon: LinkSimple, color: "text-zinc-300" };
}

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
function loginWithGoogle() {
  const redirectUrl = window.location.origin + "/dashboard";
  window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
}

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: studios = [] } = useQuery({
    queryKey: ["studios"],
    queryFn: async () => (await api.get("/studios")).data,
  });
  const { data: works = [] } = useQuery({
    queryKey: ["portfolio-public"],
    queryFn: async () => (await api.get("/portfolio")).data,
  });

  const services = [
    { icon: MicrophoneStage, name: "Recording", desc: "Full band or vocal tracking in our live rooms." },
    { icon: SlidersHorizontal, name: "Mixing + Mastering", desc: "Analog & hybrid mixing plus streaming-ready masters, delivered together." },
    { icon: MusicNotes, name: "Music", desc: "Original music production — Bhojpuri, Magahi, Hindi & Devotional styles." },
    { icon: PenNib, name: "Lyrics", desc: "Original lyrics crafted around your melody and story." },
    { icon: PianoKeys, name: "Composition", desc: "Custom melodies, chord progressions and full song composition." },
    { icon: FilmSlate, name: "Film Production", desc: "Short films, ads, promo reels — script to final cut." },
    { icon: VideoCamera, name: "Music Videos", desc: "Concept, shoot & edit for your next single or album." },
    { icon: Microphone, name: "Podcast", desc: "Studio-quality podcast recording, editing & delivery." },
  ];

  return (
    <div className="min-h-screen bg-[#05050A] text-white">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-black/40 border-b border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 h-16 flex items-center justify-between">
          <Link to="/" data-testid="brand-link" className="flex items-center gap-2 group">
            <BrandLogo size="md" className="group-hover:opacity-90 transition-opacity" />
          </Link>
          <div className="hidden md:flex items-center gap-8 text-sm text-zinc-400 font-display">
            <a data-testid="nav-services" href="#services" className="hover:text-white transition-colors">Services</a>
            <a data-testid="nav-studios" href="#studios" className="hover:text-white transition-colors">Studios</a>
            <a data-testid="nav-work" href="#work" className="hover:text-white transition-colors">Work</a>
            <a data-testid="nav-contact" href="#contact" className="hover:text-white transition-colors">Contact</a>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <button data-testid="nav-dashboard-btn" onClick={() => navigate("/dashboard")} className="text-sm bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2 rounded-md font-semibold transition-colors">Dashboard</button>
            ) : (
              <button data-testid="nav-login-btn" onClick={loginWithGoogle} className="text-sm bg-white text-black hover:bg-zinc-200 px-5 py-2 rounded-md font-semibold transition-colors flex items-center gap-2">
                <GoogleLogo weight="bold" size={16} />
                Sign in
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero-dark relative min-h-screen flex items-end overflow-hidden grain pt-16">
        <img src="https://images.unsplash.com/photo-1518972559570-7cc1309f3229?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxOTF8MHwxfHNlYXJjaHw0fHxyZWNvcmRpbmclMjBzdHVkaW8lMjBjb25zb2xlfGVufDB8fHx8MTc4NTMwMTY5NXww&ixlib=rb-4.1.0&q=85" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05050A] via-[#05050A]/60 to-transparent hero-scrim" />
        <div className="relative z-10 max-w-[1400px] mx-auto px-6 lg:px-12 pb-24 w-full">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-6">
              <span className="w-8 h-px bg-[#E11D48]" /> Est. Recording Studio · 3 Locations
            </div>
            <h1 className="font-display font-black text-6xl sm:text-7xl lg:text-8xl xl:text-9xl leading-[0.85] tracking-tighter">
              Where sound<br /><span className="text-[#E11D48] italic">becomes</span> story.
            </h1>
            <p className="mt-8 max-w-xl text-lg text-zinc-300 leading-relaxed">
              Record, mix, and master with Vedo Industries. Apply online, get a producer assigned, and preview your track before you approve delivery — all in one place.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button data-testid="hero-apply-btn" onClick={() => user ? navigate("/apply") : loginWithGoogle()} className="group bg-[#E11D48] hover:bg-[#F43F5E] px-8 py-4 rounded-md font-semibold flex items-center gap-3 transition-all active:scale-95">
                Start a project <ArrowRight weight="bold" size={18} className="group-hover:translate-x-1 transition-transform" />
              </button>
              <a href="#studios" className="text-white/80 hover:text-white px-6 py-4 flex items-center gap-2 group">
                <span className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center group-hover:border-[#E11D48] group-hover:bg-[#E11D48] transition-colors">
                  <Play weight="fill" size={14} />
                </span>
                Explore studios
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee — Music labels we've worked with */}
      <section className="border-y border-white/5 py-8 relative overflow-hidden marquee-gradient">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 mb-4">
          <div className="text-[10px] font-bold tracking-[0.3em] uppercase text-[#E11D48]">Music labels we've worked with</div>
        </div>
        <Marquee gradient={false} speed={40} pauseOnHover={true}>
          {[
            "T-Series", "Saregama", "Tips Music", "VYRL", "Wave Music",
            "Worldwide Records", "Speed Records", "Zee Music Company",
            "Times Music", "Shemaroo Music", "Ultra Music", "Ishtar Music",
            "Global Music Junction", "UBT Music", "Team Films",
            "Aradhya Music Zone", "SFC Music", "Aadishakti Films",
            "SRK Music", "Yashi Films", "IVY Music", "DRJ Records",
          ].map((w, i) => (
            <span key={i} className="marquee-item font-display font-black text-3xl sm:text-4xl tracking-tight mx-8 whitespace-nowrap transition-colors">
              {w} <span className="text-[#E11D48]">*</span>
            </span>
          ))}
        </Marquee>
      </section>

      {/* Services */}
      <section id="services" className="py-24 lg:py-32">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="flex items-end justify-between mb-16">
            <div>
              <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">01 — Services</div>
              <h2 className="font-display font-black text-4xl sm:text-5xl lg:text-6xl tracking-tighter max-w-2xl">Everything a record needs.</h2>
            </div>
            <p className="hidden md:block text-zinc-500 max-w-md text-sm">From the first take to final master. Book once, we handle the rest.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10">
            {services.map((s, i) => (
              <div key={i} className="bg-[#05050A] p-8 lg:p-10 group hover:bg-[#0F0F14] transition-colors">
                <s.icon weight="duotone" size={40} className="text-[#E11D48] mb-8" />
                <h3 className="font-display font-bold text-2xl mb-3">{s.name}</h3>
                <p className="text-zinc-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-24 lg:py-32 border-t border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="mb-16">
            <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">02 — How it works</div>
            <h2 className="font-display font-black text-4xl sm:text-5xl lg:text-6xl tracking-tighter">From apply<br />to master, in 5 steps.</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-6">
            {[
              { n: "01", t: "Apply", d: "Pick a studio, tell us about the project, and get an instant quote." },
              { n: "02", t: "Pay 50%", d: "Lock your slot with a 50% UPI deposit. Send to viveksharmaofficial6@oksbi and drop the UTR — we confirm within minutes." },
              { n: "03", t: "We create", d: "An engineer at your studio starts working. Chat directly through the dashboard." },
              { n: "04", t: "Preview", d: "Listen to your track in-app. No downloads until you're happy and paid up." },
              { n: "05", t: "Delivered", d: "Pay the final 50% and download your WAV master. Yours to release." },
            ].map((s, i) => (
              <div key={i} className="relative">
                <div className="font-mono-jb text-xs text-[#E11D48] mb-3">{s.n}</div>
                <div className="font-display font-bold text-xl mb-2">{s.t}</div>
                <p className="text-sm text-zinc-500 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 border-t border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 border border-white/10 rounded-xl overflow-hidden">
            {[
              { k: "3", u: "Studios", d: "Varanasi · Patna · Delhi" },
              { k: "25,000+", u: "Sessions", d: "Recorded, mixed, mastered" },
              { k: "48h", u: "Turnaround", d: "From booking to first cut" },
              { k: "100%", u: "Ownership", d: "Your masters, your rights" },
            ].map((s, i) => (
              <div key={i} className="bg-[#0F0F14] p-8 lg:p-10">
                <div className="font-display font-black text-4xl lg:text-5xl text-white mb-2">{s.k}</div>
                <div className="text-sm font-bold uppercase tracking-widest text-[#E11D48] mb-1">{s.u}</div>
                <div className="text-xs text-zinc-500">{s.d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Studios */}
      <section id="studios" className="py-24 lg:py-32 border-t border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="mb-16">
            <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">02 — Studios</div>
            <h2 className="font-display font-black text-4xl sm:text-5xl lg:text-6xl tracking-tighter">Three rooms.<br />One standard.</h2>
          </div>
          <div className="grid lg:grid-cols-3 gap-6">
            {studios.map((s, i) => (
              <div key={s.studio_id} data-testid={`studio-card-${i}`} className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#0F0F14] hover:border-[#E11D48]/50 transition-colors">
                <Link to={`/studios/${s.studio_id}`} className="block">
                <div className="aspect-[4/5] overflow-hidden">
                  <img src={s.image_url} alt={s.name} className="w-full h-full object-cover opacity-70 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black via-black/70 to-transparent">
                  <div className="text-xs font-bold tracking-[0.2em] uppercase text-[#E11D48] mb-2">{s.location}</div>
                  <h3 className="font-display font-bold text-2xl mb-2">{s.name}</h3>
                  <p className="text-zinc-400 text-sm mb-3">{s.description}</p>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-white group-hover:text-[#E11D48] transition-colors">
                    View studio <ArrowRight size={12} weight="bold" className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Work */}
      <section id="work" className="py-24 lg:py-32 border-t border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="flex items-end justify-between mb-16 flex-wrap gap-4">
            <div>
              <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">03 — Work</div>
              <h2 className="font-display font-black text-4xl sm:text-5xl lg:text-6xl tracking-tighter">Artists we've<br />worked with.</h2>
            </div>
            <p className="hidden md:block text-zinc-500 max-w-md text-sm">A snapshot of releases mixed & mastered by Vedo. New records added often.</p>
          </div>

          {works.length === 0 ? (
            <div className="border border-dashed border-white/10 rounded-lg p-16 text-center">
              <MusicNotes size={44} weight="duotone" className="text-[#E11D48] mx-auto mb-4" />
              <p className="text-zinc-500 text-sm max-w-md mx-auto">Portfolio is being curated. Come back soon — or start your own project below.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-px bg-white/10 border border-white/10 rounded-lg overflow-hidden">
              {works.map((w, i) => (
                <div key={w.item_id} data-testid={`work-card-${i}`} className="group bg-[#0F0F14] hover:bg-[#12121A] transition-colors relative">
                  {w.image_url ? (
                    <div className="aspect-square overflow-hidden">
                      <img src={w.image_url} alt={w.artist_name} className="w-full h-full object-cover opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700" />
                    </div>
                  ) : (
                    <div className="aspect-square flex items-center justify-center bg-gradient-to-br from-[#0F0F14] to-[#1A0510]">
                      <MusicNotes size={44} weight="duotone" className="text-[#E11D48]/40 group-hover:text-[#E11D48] transition-colors" />
                    </div>
                  )}
                  <div className="p-4 lg:p-5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#E11D48] truncate">{w.genre}</div>
                      {w.year && <div className="text-[10px] font-mono-jb text-zinc-500">{w.year}</div>}
                    </div>
                    <div className="font-display font-bold text-lg leading-tight truncate">{w.artist_name}</div>
                    {(w.song_links || []).length > 0 && (
                      <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                        {(w.song_links || []).slice(0, 3).map((s, idx) => {
                          const info = platformIconFor(s.url);
                          return (
                            <a
                              key={idx}
                              data-testid={`work-link-${i}-${idx}`}
                              href={s.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              title={s.label || s.url}
                              className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#E11D48]/60 flex items-center justify-center transition-colors"
                            >
                              <info.Icon size={13} weight="fill" className={info.color} />
                            </a>
                          );
                        })}
                        {w.song_links.length > 3 && (
                          <span className="text-[10px] font-mono-jb text-zinc-500 ml-1">+{w.song_links.length - 3}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA + Contact form */}
      <section id="contact" className="py-32 border-t border-white/5">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="hero-dark relative overflow-hidden rounded-2xl border border-white/10 p-12 lg:p-16">
              <img src="https://images.unsplash.com/photo-1526218626217-dc65a29bb444?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NjZ8MHwxfHNlYXJjaHwyfHxtdXNpYyUyMGFydGlzdCUyMHNpbmdpbmclMjBtaWNyb3Bob25lfGVufDB8fHx8MTc4NTMwMTY5NXww&ixlib=rb-4.1.0&q=85" alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#05050A] via-[#05050A]/70 to-transparent hero-scrim" />
              <div className="relative">
                <h2 className="font-display font-black text-3xl sm:text-5xl tracking-tighter">Ready to <span className="text-[#E11D48] italic">record</span>?</h2>
                <p className="mt-6 text-zinc-300">Apply in under 2 minutes. Pay 50% to lock your slot — the rest before we deliver the final master.</p>
                <button data-testid="cta-apply-btn" onClick={() => user ? navigate("/apply") : loginWithGoogle()} className="mt-8 bg-[#E11D48] hover:bg-[#F43F5E] px-8 py-4 rounded-md font-semibold flex items-center gap-3 transition-all active:scale-95">
                  Apply now <ArrowRight weight="bold" size={18} />
                </button>
              </div>
            </div>
            <LeadForm />
          </div>
        </div>
      </section>

      <footer className="border-t border-white/5 py-10">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-12 grid grid-cols-1 md:grid-cols-2 gap-8 text-xs text-zinc-600">
          <div className="flex flex-col gap-3 items-center md:items-start text-center md:text-left">
            <div className="font-display tracking-tight text-zinc-500">© {new Date().getFullYear()} Vedo Industries Pvt Ltd · All rights reserved</div>
            <div data-testid="credit-line" className="text-[11px] tracking-wide text-zinc-500">
              Designed & developed by <span className="text-white font-semibold">Pratham Sharma</span>
            </div>
            <div className="flex items-center gap-5 mt-2">
              <a
                data-testid="footer-instagram"
                href="https://www.instagram.com/vedoindustries?utm_source=qr"
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-2 text-zinc-500 hover:text-[#E11D48] transition-colors group"
              >
                <span className="w-8 h-8 rounded-full border border-white/10 group-hover:border-[#E11D48] flex items-center justify-center">
                  <InstagramLogo weight="bold" size={14} />
                </span>
                <span className="font-mono-jb">@vedoindustries</span>
              </a>
              <div className="flex items-center gap-2 text-zinc-500"><Headphones weight="bold" size={14} /> Crafted for artists</div>
            </div>
          </div>

          <address
            data-testid="footer-address"
            className="not-italic flex flex-col gap-2 items-center md:items-end text-center md:text-right leading-relaxed"
          >
            <div className="font-display font-black tracking-tight text-white text-sm">Vedo Industries Pvt Ltd</div>
            <div className="flex items-start gap-2 text-zinc-400 text-[11px] max-w-xs">
              <MapPin size={13} weight="fill" className="text-[#E11D48] shrink-0 mt-0.5" />
              <span>Infront Of Orbit City, Ashapur Rd, Tilamapur, Varanasi, Uttar Pradesh 221007</span>
            </div>
            <a
              data-testid="footer-phone"
              href="tel:+919569199592"
              className="flex items-center gap-2 text-zinc-300 hover:text-[#E11D48] transition-colors font-mono-jb text-[11px]"
            >
              <Phone size={13} weight="fill" className="text-[#E11D48]" />
              +91 9569199592
            </a>
          </address>
        </div>
      </footer>
    </div>
  );
}

function LeadForm() {
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", message: "" });
  const [done, setDone] = React.useState(false);
  const submit = useMutation({
    mutationFn: async () => api.post("/prospects", form),
    onSuccess: () => { setDone(true); toast.success("We'll be in touch shortly"); },
    onError: (e) => toast.error(e.response?.data?.detail || "Something went wrong"),
  });
  if (done) return (
    <div className="border border-emerald-500/30 bg-emerald-500/5 rounded-2xl p-12 flex flex-col items-center justify-center text-center">
      <CheckCircle weight="fill" size={48} className="text-emerald-400 mb-4" />
      <h3 className="font-display font-bold text-2xl mb-2">Thanks {form.name.split(" ")[0]}!</h3>
      <p className="text-zinc-400 max-w-sm">We've got your message. Someone from Vedo will reach out to <span className="text-white">{form.email}</span> within 24 hours.</p>
    </div>
  );
  return (
    <div className="border border-white/10 rounded-2xl p-8 lg:p-12 bg-[#0F0F14]">
      <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Get in touch</div>
      <h3 className="font-display font-black text-3xl tracking-tighter mb-2">Not ready to book yet?</h3>
      <p className="text-sm text-zinc-500 mb-6">Drop your details — we'll reach out with a quote & options.</p>
      <div className="space-y-3">
        <input data-testid="lead-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-3 text-sm focus:border-[#E11D48] focus:outline-none" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input data-testid="lead-email" required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-3 text-sm focus:border-[#E11D48] focus:outline-none" />
          <input data-testid="lead-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-3 text-sm focus:border-[#E11D48] focus:outline-none" />
        </div>
        <textarea data-testid="lead-message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={3} placeholder="Tell us about your project…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-3 text-sm focus:border-[#E11D48] focus:outline-none resize-none" />
        <button data-testid="lead-submit" disabled={!form.name || !form.email || submit.isPending} onClick={() => submit.mutate()} className="w-full bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 py-3 rounded-md font-semibold flex items-center justify-center gap-2 transition-all active:scale-95">
          {submit.isPending ? "Sending…" : <>Send message <PaperPlaneTilt weight="fill" size={16} /></>}
        </button>
      </div>
    </div>
  );
}
