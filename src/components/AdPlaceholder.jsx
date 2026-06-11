import React from 'react';

const MOCK_ADS = [
  {
    title: "Vercel Web Hosting",
    description: "Deploy your frontend apps globally with zero configuration. Fast, reliable, and free for hobbyists.",
    cta: "Deploy Now",
    domain: "vercel.com",
    badge: "Sponsored"
  },
  {
    title: "Cloudinary Image API",
    description: "Automate image conversion, optimization, and responsive delivery at scale with our media API.",
    cta: "Get Started Free",
    domain: "cloudinary.com",
    badge: "Sponsored"
  },
  {
    title: "Figma UI/UX Design",
    description: "Design, prototype, and collaborate in real-time. Join millions of designers using Figma.",
    cta: "Try Figma",
    domain: "figma.com",
    badge: "Sponsored"
  }
];

export default function AdPlaceholder({ type = 'leaderboard', className = '' }) {
  // Select a random ad from the list
  // Note: We use a static index based on the type to prevent re-rendering layout shift on every small state update
  const adIndex = type === 'leaderboard' ? 0 : 1;
  const ad = MOCK_ADS[adIndex];

  if (type === 'leaderboard') {
    return (
      <div className={`w-full max-w-[728px] h-[90px] bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex items-center justify-between px-6 py-2 relative group hover:border-violet-500/50 transition-colors duration-300 ${className}`}>
        {/* Ad Tag */}
        <span className="absolute top-1 right-2 text-[9px] font-semibold text-slate-500 uppercase tracking-widest">
          {ad.badge}
        </span>
        
        {/* Ad Content */}
        <div className="flex items-center space-x-4 max-w-[75%]">
          <div className="w-12 h-12 bg-gradient-to-tr from-violet-600 to-indigo-600 rounded-lg flex items-center justify-center font-bold text-white shrink-0 shadow-md">
            AD
          </div>
          <div className="text-left">
            <h4 className="text-sm font-semibold text-slate-200 group-hover:text-violet-400 transition-colors">
              {ad.title}
            </h4>
            <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
              {ad.description}
            </p>
            <span className="text-[10px] text-violet-500 block">
              {ad.domain}
            </span>
          </div>
        </div>

        {/* CTA Button */}
        <button className="bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs px-4 py-2 rounded-md transition-colors duration-300 cursor-pointer shadow-sm">
          {ad.cta}
        </button>
      </div>
    );
  }

  // 300x250 Rectangle Ad
  return (
    <div className={`w-[300px] h-[250px] bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex flex-col justify-between p-5 relative group hover:border-violet-500/50 transition-colors duration-300 ${className}`}>
      {/* Ad Tag */}
      <span className="absolute top-2 right-3 text-[9px] font-semibold text-slate-500 uppercase tracking-widest">
        {ad.badge}
      </span>

      {/* Ad Graphic & Title */}
      <div className="text-left mt-2">
        <div className="flex items-center space-x-3 mb-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-md">
            AD
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-200 group-hover:text-cyan-400 transition-colors">
              {ad.title}
            </h4>
            <span className="text-xs text-cyan-500">
              {ad.domain}
            </span>
          </div>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          {ad.description}
        </p>
      </div>

      {/* CTA Button */}
      <button className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs py-2.5 rounded-md transition-colors duration-300 cursor-pointer shadow-sm mt-4">
        {ad.cta}
      </button>
    </div>
  );
}
