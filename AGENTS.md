# Project Design & Architecture Rules (قواعد ومعايير تصميم وتطوير التطبيق)

Welcome to the project. Every contributor and AI agent operating in this workspace must strictly follow these core architecture and UI/UX governance rules:

---

## 1. Centralized Localization & Text Strings (مركزية النصوص واللغات)
- **Zero Hardcoded Strings:** Never hardcode text, labels, titles, descriptions, placeholders, alerts, or button labels directly inside UI components or pages.
- **Single Source of Truth:** All user-facing text must be stored in a centralized localization file (e.g., `src/locales/strings.json`, `src/constants/strings.ts`, or the project's dedicated i18n dictionary).
- **Multi-Language Support (i18n):** All UI components must consume strings via keys or localization hooks to allow seamless instant language switching (Arabic, English, etc.) without touching component code.

---

## 2. Centralized Color Tokens (مركزية الألوان ومتغيرات التصميم)
- **Zero Raw Color Codes:** Never write raw HEX, RGB, or HSL color codes (e.g., `#2563EB`, `#FFFFFF`) directly inside component markup or inline styles.
- **Design Tokens Architecture:** All colors must be imported from a centralized design tokens file (e.g., `src/theme/colors.ts`, `src/constants/colors.ts`, or global CSS variables).
- **Semantic Mapping:** Colors must be assigned semantic names (e.g., `color.primary`, `color.surface`, `color.textPrimary`, `color.border`, `color.status.error`) to support easy theming and palette adjustments from one place.

---

## 3. Strict Zero Emojis Policy (منع استخدام الإيموجي نهائياً)
- **No Emojis Anywhere:** Strictly do not use emojis in UI headings, subheadings, cards, button labels, notifications, badges, or empty states.
- **Executive Polish:** The application interface must maintain a sleek, premium, modern, executive visual identity without playful or informal emoji clutter.

---

## 4. Minimalist & Functional-Only Icons (منع الأيقونات غير الضرورية والزخرفية)
- **Strictly Functional:** Never add decorative or superfluous icons just to fill space or "decorate" headers, lists, or buttons.
- **Rule of Necessity:** Only use an icon if it provides immediate functional clarity that text alone cannot efficiently provide (e.g., a Back chevron, a Search magnifying glass, a Clear cross).
- **No Clutter:** If an element works cleanly without an icon, keep it text-only or layout-only. Zero visual noise.

---

## 5. Mobile Ergonomics & Clean Executive UI
- Minimum touch target of **48×48dp** (or **44×44pt**) for all interactive elements.
- Strict adherence to safe areas (`safe-area-inset-top`, `safe-area-inset-bottom`).
- Intentional whitespace, clear visual hierarchy, and professional typography.
- Complete state coverage: Default, Hover/Active, Disabled, Loading, Empty, and Error states.

