import { motion } from 'motion/react';

export function KaguaLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#090D16" />
      <path
        d="M9.5 8.5V23.5M9.5 16L17.5 8.5M12.5 13.5L18.5 23.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.5" cy="10.5" r="2.5" fill="#10B981" />
    </svg>
  );
}

export function ChatLedgerSvg({ hovered }: { hovered?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#10B981]"
      aria-hidden="true"
    >
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7A2.5 2.5 0 0 1 17.5 15H10l-4 4v-4H6.5A2.5 2.5 0 0 1 4 12.5v-7Z" />
      <motion.path
        d="M8 8h8"
        animate={hovered ? { pathLength: [0.3, 1] } : { pathLength: 1 }}
        transition={{ duration: 0.35 }}
      />
      <motion.path
        d="M8 11h5"
        animate={hovered ? { pathLength: [0.3, 1] } : { pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.06 }}
      />
    </svg>
  );
}

export function LowStockBellSvg({ hovered }: { hovered?: boolean }) {
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#F59E0B]"
      aria-hidden="true"
      animate={hovered ? { rotate: [0, -10, 10, -5, 0] } : { rotate: 0 }}
      transition={{ duration: 0.45 }}
      style={{ originX: '50%', originY: '20%' }}
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      <circle cx="18.5" cy="5.5" r="2" fill="#F59E0B" stroke="none" />
    </motion.svg>
  );
}

export function ChannelBridgeSvg({ hovered }: { hovered?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#10B981]"
      aria-hidden="true"
    >
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="6" cy="17" r="2.5" />
      <rect x="15" y="9" width="6" height="6" rx="1.5" />
      <motion.path
        d="M8.5 7.5C11.5 7.5 12 11 15 11"
        animate={hovered ? { pathLength: [0.3, 1] } : { pathLength: 1 }}
        transition={{ duration: 0.35 }}
      />
      <motion.path
        d="M8.5 16.5C11.5 16.5 12 13 15 13"
        animate={hovered ? { pathLength: [0.3, 1] } : { pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.06 }}
      />
    </svg>
  );
}

export function ProfitBarsSvg({ hovered }: { hovered?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#10B981]"
      aria-hidden="true"
    >
      <path d="M3 20h18" />
      <motion.path
        d="M7 20v-5"
        animate={hovered ? { scaleY: [0.6, 1.15, 1] } : { scaleY: 1 }}
        transition={{ duration: 0.35 }}
        style={{ originY: '20px' }}
      />
      <motion.path
        d="M12 20V10"
        animate={hovered ? { scaleY: [0.6, 1.12, 1] } : { scaleY: 1 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        style={{ originY: '20px' }}
      />
      <motion.path
        d="M17 20V5"
        animate={hovered ? { scaleY: [0.6, 1.1, 1] } : { scaleY: 1 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        style={{ originY: '20px' }}
      />
    </svg>
  );
}

export function AuditCheckSvg({ hovered }: { hovered?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#10B981]"
      aria-hidden="true"
    >
      <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3Z" />
      <motion.path
        d="M9 12.2l2 2 4-4.2"
        animate={hovered ? { pathLength: [0, 1] } : { pathLength: 1 }}
        transition={{ duration: 0.38 }}
      />
    </svg>
  );
}

export function StatementExportSvg({ hovered }: { hovered?: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#10B981]"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <motion.g
        animate={hovered ? { y: [0, 2, 0] } : { y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <path d="M12 11v6" />
        <path d="M9.5 14.5L12 17l2.5-2.5" />
      </motion.g>
    </svg>
  );
}
