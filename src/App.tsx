import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, MapPin, Star, Utensils, Globe, MessageSquare, Loader2, X, ChevronRight, ExternalLink } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { cn } from './lib/utils';
import {
  getRestaurants,
  getReviewAnalysis,
  type MapsGroundingChunk,
} from './services/gemini';

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// --- Types ---
interface Restaurant {
  name: string;
  address: string;
  rating: string;
  category: string;
  description: string;
  mapsUrl?: string;
}

// --- Components ---

export default function App() {
  const [country, setCountry] = useState('한국');
  const [category, setCategory] = useState('한식');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ text: string; groundingChunks: MapsGroundingChunk[] } | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const categories = ['한식', '중식', '양식', '일식', '카페', '디저트'];
  const countries = ['한국', '일본', '중국', '미국', '프랑스', '이탈리아', '태국', '베트남'];

  const handleSearch = async () => {
    setLoading(true);
    setResult(null);
    setSearchError(null);
    try {
      const data = await getRestaurants(country, category);
      setResult(data);
    } catch (error) {
      console.error(error);
      setSearchError(
        error instanceof Error ? error.message : '맛집 정보를 불러오는 중 오류가 발생했습니다.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSelectedRestaurant(trimmed);
    setAnalyzing(true);
    setAnalysis(null);
    try {
      const data = await getReviewAnalysis(trimmed, country);
      setAnalysis(data);
    } catch (error) {
      console.error(error);
      setAnalysis(
        error instanceof Error ? error.message : '오류가 발생했습니다.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-lg shadow-orange-200">
              <Utensils size={20} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Global Gourmet Guide</h1>
          </div>
          <nav className="hidden md:block">
            <ul className="flex gap-6 text-sm font-medium text-slate-600">
              <li className="hover:text-orange-500 cursor-pointer transition-colors">홈</li>
              <li className="hover:text-orange-500 cursor-pointer transition-colors">즐겨찾기</li>
              <li className="hover:text-orange-500 cursor-pointer transition-colors">커뮤니티</li>
            </ul>
          </nav>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Hero Section */}
        <section className="mb-12 text-center">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 text-4xl font-extrabold tracking-tight text-slate-900 md:text-5xl"
          >
            전 세계 최고의 <span className="text-orange-500">맛집</span>을 찾아보세요
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mx-auto max-w-2xl text-lg text-slate-600"
          >
            AI가 분석한 생생한 리뷰와 함께 국가별, 카테고리별 미식 여행을 떠나보세요.
          </motion.p>
        </section>

        {/* Search Controls */}
        <section className="mx-auto mb-12 max-w-4xl rounded-3xl bg-white p-6 shadow-xl shadow-slate-200/50">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Globe size={16} className="text-orange-500" /> 국가 선택
              </label>
              <select 
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:border-orange-500 focus:ring-orange-500"
              >
                {countries.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Utensils size={16} className="text-orange-500" /> 카테고리
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-xs font-medium transition-all",
                      category === cat 
                        ? "bg-orange-500 text-white shadow-md shadow-orange-200" 
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-end">
              <button
                onClick={handleSearch}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white transition-all hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? <Loader2 className="animate-spin" size={18} /> : <Search size={18} />}
                맛집 검색하기
              </button>
            </div>
          </div>
        </section>

        {/* Results Section */}
        <section className="min-h-[400px]">
          {loading && (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="mb-4 animate-spin text-orange-500" size={48} />
              <p className="text-slate-500">AI가 최고의 맛집을 선별하고 있습니다...</p>
            </div>
          )}

          {!loading && result && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid gap-8 lg:grid-cols-2"
            >
              {/* Main Content */}
              <div className="rounded-3xl bg-white p-8 shadow-lg shadow-slate-200/50">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="text-2xl font-bold text-slate-900">{country} {category} 추천 리스트</h3>
                  <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-600">AI 추천</span>
                </div>
                <div className="prose prose-slate max-w-none">
                  <ReactMarkdown>{result.text}</ReactMarkdown>
                </div>
              </div>

              {/* Maps & Actions */}
              <div className="space-y-6">
                <div className="rounded-3xl bg-slate-900 p-8 text-white shadow-xl">
                  <h4 className="mb-4 flex items-center gap-2 text-lg font-bold">
                    <MapPin size={20} className="text-orange-500" /> 구글 지도 링크
                  </h4>
                  <div className="space-y-3">
                    {result.groundingChunks
                      .filter((c) => c.maps && isSafeHttpUrl(c.maps.uri))
                      .map((chunk, idx) => (
                        <a
                          key={idx}
                          href={chunk.maps?.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-xl bg-white/10 p-4 transition-all hover:bg-white/20"
                        >
                          <span className="font-medium">{chunk.maps?.title || '구글 지도에서 보기'}</span>
                          <ExternalLink size={16} className="text-slate-400" />
                        </a>
                      ))}
                    {result.groundingChunks.filter((c) => c.maps && isSafeHttpUrl(c.maps.uri)).length === 0 && (
                      <p className="text-sm text-slate-400 italic">지도 정보를 불러오는 중입니다...</p>
                    )}
                  </div>
                </div>

                <div className="rounded-3xl bg-white p-8 shadow-lg shadow-slate-200/50 border border-orange-100">
                  <h4 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
                    <MessageSquare size={20} className="text-orange-500" /> AI 리뷰 분석
                  </h4>
                  <p className="mb-6 text-sm text-slate-600">
                    식당 이름을 입력하거나 위 리스트에서 선택하여 AI의 심층 리뷰 분석을 받아보세요.
                  </p>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="식당 이름 입력..."
                      className="flex-1 rounded-xl border-slate-200 bg-slate-50 px-4 py-2 text-sm focus:border-orange-500 focus:ring-orange-500"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAnalyze(e.currentTarget.value);
                      }}
                    />
                    <button 
                      className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600"
                      onClick={() => {
                        const input = document.querySelector('input[type="text"]') as HTMLInputElement;
                        if (input.value) handleAnalyze(input.value);
                      }}
                    >
                      분석
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {!loading && !result && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-slate-300">
                <Search size={40} />
              </div>
              {searchError ? (
                <>
                  <h3 className="mb-2 text-xl font-bold text-slate-900">검색에 실패했습니다</h3>
                  <p className="max-w-md text-slate-500">{searchError}</p>
                </>
              ) : (
                <>
                  <h3 className="mb-2 text-xl font-bold text-slate-900">검색 결과가 없습니다</h3>
                  <p className="text-slate-500">국가와 카테고리를 선택하고 맛집을 검색해보세요.</p>
                </>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Review Analysis Modal */}
      <AnimatePresence>
        {selectedRestaurant && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 p-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-500">
                    <Star size={20} fill="currentColor" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{selectedRestaurant}</h3>
                    <p className="text-xs text-slate-500">AI 리뷰 분석 결과</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedRestaurant(null)}
                  className="rounded-full p-2 hover:bg-slate-100 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="max-h-[70vh] overflow-y-auto p-8">
                {analyzing ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Loader2 className="mb-4 animate-spin text-orange-500" size={40} />
                    <p className="text-slate-500">수천 개의 리뷰를 분석 중입니다...</p>
                  </div>
                ) : (
                  <div className="prose prose-slate max-w-none">
                    <ReactMarkdown>{analysis || ""}</ReactMarkdown>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 bg-slate-50 p-6 flex justify-end">
                <button 
                  onClick={() => setSelectedRestaurant(null)}
                  className="rounded-xl bg-slate-900 px-6 py-2 text-sm font-bold text-white hover:bg-slate-800"
                >
                  확인
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="mt-20 border-t border-slate-200 bg-white py-12">
        <div className="container mx-auto px-4 text-center">
          <div className="mb-6 flex items-center justify-center gap-2">
            <Utensils size={24} className="text-orange-500" />
            <span className="text-xl font-bold tracking-tight">Global Gourmet Guide</span>
          </div>
          <p className="text-sm text-slate-500">
            © 2026 Global Gourmet Guide. All rights reserved. <br />
            Powered by Google Gemini AI & Google Maps.
          </p>
        </div>
      </footer>
    </div>
  );
}
