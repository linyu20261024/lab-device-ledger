import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff, History, Trash2, X } from 'lucide-react';
import { MemoryItem } from '../types/device';

interface SmartMemoryInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  suggestions: MemoryItem[];
  onRemoveMemory?: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  isPassword?: boolean;
  mono?: boolean;
  helperText?: string;
  extraPresets?: readonly string[];
}

export const SmartMemoryInput: React.FC<SmartMemoryInputProps> = ({
  id,
  label,
  value,
  onChange,
  suggestions,
  onRemoveMemory,
  placeholder,
  required = false,
  isPassword = false,
  mono = false,
  helperText,
  extraPresets,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const query = value.trim().toLowerCase();
    const seen = new Set<string>();
    const combined: Array<{ value: string; count?: number; isPreset?: boolean }> = [];

    for (const item of suggestions) {
      if (!seen.has(item.value)) {
        seen.add(item.value);
        if (!query || item.value.toLowerCase().includes(query)) {
          combined.push({ value: item.value, count: item.count });
        }
      }
    }

    if (extraPresets) {
      for (const preset of extraPresets) {
        if (!seen.has(preset)) {
          seen.add(preset);
          if (!query || preset.toLowerCase().includes(query)) {
            combined.push({ value: preset, isPreset: true });
          }
        }
      }
    }

    return combined.slice(0, 14);
  }, [suggestions, extraPresets, value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen || filteredOptions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      onChange(filteredOptions[activeIndex].value);
      setIsOpen(false);
      setActiveIndex(-1);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const maskSecret = (str: string) => {
    if (str.length <= 2) return '••';
    return `${str.slice(0, 1)}${'•'.repeat(Math.min(6, str.length - 2))}${str.slice(-1)}`;
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </label>
        {suggestions.length > 0 && (
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs text-blue-700 hover:text-blue-800 font-medium cursor-pointer"
          >
            <History className="w-3 h-3" />
            <span>记忆 ({suggestions.length})</span>
          </button>
        )}
      </div>

      <div className="relative flex items-center">
        <input
          id={id}
          type={isPassword && !showPassword ? 'password' : 'text'}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition-colors ${
            mono ? 'font-mono' : ''
          } ${isPassword ? 'pr-20' : 'pr-16'}`}
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setIsOpen(true);
              }}
              aria-label={`清空${label}`}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? '隐藏密码' : '显示密码'}
              className="p-1.5 text-slate-500 hover:text-slate-700 rounded-md cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}

          {filteredOptions.length > 0 && (
            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              aria-label={`展开${label}历史记忆`}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {helperText && <p className="mt-1 text-xs text-slate-500">{helperText}</p>}

      {isOpen && filteredOptions.length > 0 && (
        <div
          role="listbox"
          aria-label={`${label}历史建议`}
          className="absolute z-40 mt-1.5 w-full max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1"
        >
          <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-slate-100 flex items-center justify-between">
            <span>历史输入记忆与可选项（点击直接填入或修改）</span>
          </div>
          {filteredOptions.map((option, idx) => {
            const displayVal =
              isPassword && !showPassword ? maskSecret(option.value) : option.value;
            const isSelected = option.value === value;
            return (
              <div
                key={option.value}
                role="option"
                aria-selected={isSelected}
                className={`flex items-center justify-between px-3 min-h-[42px] sm:min-h-[36px] text-sm cursor-pointer transition-colors ${
                  idx === activeIndex
                    ? 'bg-blue-50 text-blue-900'
                    : isSelected
                    ? 'bg-slate-50 text-blue-700 font-medium'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(option.value);
                  setIsOpen(false);
                }}
              >
                <span className={`truncate pr-2 ${mono ? 'font-mono text-xs sm:text-sm' : ''}`}>
                  {displayVal}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {option.isPreset ? '预置' : `${option.count ?? 1}次`}
                  </span>
                  {!option.isPreset && onRemoveMemory && (
                    <button
                      type="button"
                      title="从记忆中移除"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRemoveMemory(option.value);
                      }}
                      className="p-1 text-slate-300 hover:text-red-600 rounded transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
