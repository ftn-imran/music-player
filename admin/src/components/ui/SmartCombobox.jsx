import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, PlusCircle, Check, X } from 'lucide-react';

export default function SmartCombobox({
  label,
  required = false,
  placeholder = 'Search or type new name...',
  options = [],
  value = { id: '', label: '' },
  onChange,
  allowClear = false,
}) {
  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState(value?.label || '');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const nextLabel = value?.label || '';
    setInputText(nextLabel);
    if (inputRef.current && nextLabel.trim()) {
      inputRef.current.setCustomValidity('');
    }
  }, [value?.label, value?.id]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const query = inputText.trim().toLowerCase();
  const filtered = options.filter((opt) =>
    opt.label.toLowerCase().includes(query)
  );
  const exactMatch = options.find((opt) => opt.label.toLowerCase() === query);

  const handleTextChange = (text) => {
    setInputText(text);
    setOpen(true);

    const matched = options.find(
      (opt) => opt.label.toLowerCase() === text.trim().toLowerCase()
    );
    if (matched) {
      onChange({ id: matched.id, label: matched.label });
    } else {
      onChange({ id: '', label: text });
    }
  };

  const selectOption = (opt) => {
    setInputText(opt.label);
    onChange({ id: opt.id, label: opt.label });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative space-y-1">
      {label && (
        <label className="block text-xs font-medium text-white/85">
          {label} {required && <span className="text-[#f9f871]">*</span>}
        </label>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          required={required}
          value={inputText}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            e.target.setCustomValidity(
              required && !val.trim() ? 'Please enter a valid value.' : ''
            );
            handleTextChange(val);
          }}
          placeholder={placeholder}
          className="w-full pl-3.5 pr-14 py-2.5 rounded-xl sw-input text-sm"
        />

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {allowClear && inputText && (
            <button
              type="button"
              onClick={() => {
                setInputText('');
                onChange({ id: '', label: '' });
              }}
              className="p-1 text-white/65 hover:text-[#f9f871]"
              title="Clear"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="p-1 text-white/65 hover:text-[#8bd377]"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                open ? 'rotate-180 text-[#8bd377]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {inputText.trim() && !exactMatch && (
        <p className="text-[11px] text-[#f9f871] flex items-center gap-1 pt-0.5 font-medium">
          <PlusCircle className="w-3 h-3 flex-shrink-0" />
          <span>Will auto-create "{inputText.trim()}" on save</span>
        </p>
      )}

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 max-h-48 overflow-y-auto rounded-2xl bg-[#004558] border border-[#007577] shadow-2xl z-40 py-1.5">
          {inputText.trim() && !exactMatch && (
            <button
              type="button"
              onClick={() => {
                onChange({ id: '', label: inputText.trim() });
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-[#f9f871] hover:bg-[#007577]/70 font-semibold text-left border-b border-[#007577]/50"
            >
              <PlusCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Create new "{inputText.trim()}"</span>
            </button>
          )}

          {filtered.length === 0 ? (
            <p className="px-3.5 py-2.5 text-xs text-white/60">
              No existing matches found. Type to create a new entry.
            </p>
          ) : (
            filtered.map((opt) => {
              const isSelected = value?.id === opt.id && opt.id !== '';
              return (
                <button
                  key={opt.id || opt.label}
                  type="button"
                  onClick={() => selectOption(opt)}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition ${
                    isSelected
                      ? 'bg-[#007577] text-[#f9f871] font-semibold'
                      : 'text-white/90 hover:bg-[#007577]/60 hover:text-[#8bd377]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}