import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Image, Loader2, Download, Plus, X } from "lucide-react";

const PRESETS = [
  { label: "Attention Flow Diagram", prompt: "A clean, academic-style conceptual diagram showing cognitive attention flow through digital systems, with arrows indicating attention pathways, labeled nodes for input stimuli, attention filters, and cognitive load. Minimalist scientific illustration, white background, blue and navy color scheme." },
  { label: "Digital Equity Model", prompt: "An academic research figure showing a digital equity framework model with concentric circles or layered hierarchy diagram. Clean scholarly visualization, labeled tiers for access, engagement, outcomes. Professional academic publication style, white background." },
  { label: "CAS Score Bar Chart", prompt: "A professional academic bar chart visualization showing Cognitive Attentional Standard scores across multiple platforms. Clean scholarly style with labeled axes, legend, and professional data visualization aesthetic suitable for an academic paper. White background, blue and gray tones." },
  { label: "Research Framework", prompt: "A clean academic conceptual framework diagram for a research paper, showing interconnected boxes with arrows indicating relationships between variables. Scholarly publication style, labeled components, minimal design. Black text on white background." },
];

export default function PaperImageGenerator({ paperTitle }) {
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [images, setImages] = useState([]);
  const [error, setError] = useState(null);

  const generate = async (customPrompt) => {
    const finalPrompt = customPrompt || prompt.trim();
    if (!finalPrompt) return;
    setGenerating(true);
    setError(null);
    try {
      const fullPrompt = paperTitle
        ? `${finalPrompt}. This figure is for an academic research paper titled "${paperTitle}".`
        : finalPrompt;
      const res = await base44.integrations.Core.GenerateImage({ prompt: fullPrompt });
      if (res?.url) {
        setImages(prev => [{ url: res.url, prompt: finalPrompt, label: `Figure ${prev.length + 1}` }, ...prev]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-800">
        <Image className="w-4 h-4 text-violet-400" />
        <span className="text-sm font-semibold text-slate-200">Paper Image Generator</span>
        <span className="text-xs text-slate-500 ml-1">— Generate figures for your paper</span>
      </div>

      <div className="p-5 space-y-4">
        {/* Quick Presets */}
        <div>
          <p className="text-xs font-semibold text-slate-400 mb-2">Quick Presets</p>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => generate(p.prompt)}
                disabled={generating}
                className="text-left text-xs px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:border-violet-600/50 hover:text-violet-300 transition-colors disabled:opacity-40"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Prompt */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-slate-400">Custom Figure Description</Label>
          <div className="flex gap-2">
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && generate()}
              placeholder="Describe the figure you want to generate…"
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 text-xs"
            />
            <Button
              size="sm"
              onClick={() => generate()}
              disabled={generating || !prompt.trim()}
              className="bg-violet-600 hover:bg-violet-700 text-white shrink-0 gap-1"
            >
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Generate
            </Button>
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-400 bg-red-900/20 border border-red-800/30 rounded px-3 py-2">{error}</p>
        )}

        {generating && (
          <div className="flex items-center gap-3 p-4 bg-violet-900/10 border border-violet-800/30 rounded-lg">
            <Loader2 className="w-4 h-4 text-violet-400 animate-spin flex-shrink-0" />
            <p className="text-xs text-violet-300">Generating academic figure… this takes about 10 seconds.</p>
          </div>
        )}

        {/* Generated Images */}
        {images.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Generated Figures</p>
            {images.map((img, i) => (
              <div key={i} className="border border-slate-700 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 border-b border-slate-700">
                  <span className="text-xs font-semibold text-slate-300">{img.label}</span>
                  <a
                    href={img.url}
                    download={`${img.label.replace(' ', '_')}.png`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    <Download className="w-3 h-3" /> Download
                  </a>
                </div>
                <img src={img.url} alt={img.label} className="w-full object-contain max-h-64 bg-white" />
                <div className="px-3 py-2 bg-slate-800/30">
                  <p className="text-xs text-slate-500 italic line-clamp-2">{img.prompt}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}