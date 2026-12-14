import { useEffect } from 'react';
import { motion, useAnimation, useReducedMotion } from 'motion/react';

export interface AnimatedIconProps {
  className?: string;
  strokeWidth?: number;
  active?: boolean;
  hovered?: boolean;
}

function useIconAnimation(active?: boolean, hovered?: boolean) {
  const controls = useAnimation();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced) return;
    if (hovered || active) {
      void controls.start('animate');
    } else {
      void controls.start('normal');
    }
  }, [active, hovered, controls, prefersReduced]);

  const handleMouseEnter = () => {
    if (!prefersReduced) {
      void controls.start('animate');
    }
  };

  const handleMouseLeave = () => {
    if (!prefersReduced && !active) {
      void controls.start('normal');
    }
  };

  return { controls, handleMouseEnter, handleMouseLeave };
}

export function AnimatedLayoutDashboardIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
    >
      <motion.rect
        width="7"
        height="9"
        x="3"
        y="3"
        rx="1"
        variants={{
          normal: { translateY: 0, scale: 1 },
          animate: { translateY: -1, scale: 1.04, transition: { type: 'spring', stiffness: 320, damping: 18 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.rect
        width="7"
        height="5"
        x="14"
        y="3"
        rx="1"
        variants={{
          normal: { translateX: 0, scale: 1 },
          animate: { translateX: 1, scale: 1.04, transition: { type: 'spring', stiffness: 320, damping: 18, delay: 0.04 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.rect
        width="7"
        height="9"
        x="14"
        y="12"
        rx="1"
        variants={{
          normal: { translateY: 0, scale: 1 },
          animate: { translateY: 1, scale: 1.04, transition: { type: 'spring', stiffness: 320, damping: 18, delay: 0.08 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.rect
        width="7"
        height="5"
        x="3"
        y="16"
        rx="1"
        variants={{
          normal: { translateX: 0, scale: 1 },
          animate: { translateX: -1, scale: 1.04, transition: { type: 'spring', stiffness: 320, damping: 18, delay: 0.06 } },
        }}
        animate={controls}
        initial="normal"
      />
    </svg>
  );
}

export function AnimatedReceiptTextIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { rotate: 0, scale: 1 },
        animate: { rotate: [0, -3, 2, 0], scale: 1.04, transition: { duration: 0.35 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
      <motion.path
        d="M14 8H8"
        variants={{
          normal: { pathLength: 1, opacity: 1 },
          animate: { pathLength: [0.2, 1], opacity: [0.5, 1], transition: { duration: 0.3 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M16 12H8"
        variants={{
          normal: { pathLength: 1, opacity: 1 },
          animate: { pathLength: [0.2, 1], opacity: [0.5, 1], transition: { duration: 0.3, delay: 0.06 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M13 16H8"
        variants={{
          normal: { pathLength: 1, opacity: 1 },
          animate: { pathLength: [0.2, 1], opacity: [0.5, 1], transition: { duration: 0.3, delay: 0.12 } },
        }}
        animate={controls}
        initial="normal"
      />
    </motion.svg>
  );
}

export function AnimatedFileSpreadsheetIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { scale: 1, translateY: 0 },
        animate: { scale: 1.05, translateY: -1, transition: { type: 'spring', stiffness: 320, damping: 18 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <motion.path
        d="M8 13h2"
        variants={{
          normal: { opacity: 1 },
          animate: { opacity: [0.35, 1], transition: { duration: 0.25 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M14 13h2"
        variants={{
          normal: { opacity: 1 },
          animate: { opacity: [0.35, 1], transition: { duration: 0.25, delay: 0.05 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M8 17h2"
        variants={{
          normal: { opacity: 1 },
          animate: { opacity: [0.35, 1], transition: { duration: 0.25, delay: 0.08 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M14 17h2"
        variants={{
          normal: { opacity: 1 },
          animate: { opacity: [0.35, 1], transition: { duration: 0.25, delay: 0.12 } },
        }}
        animate={controls}
        initial="normal"
      />
    </motion.svg>
  );
}

export function AnimatedPackageIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { translateY: 0, rotate: 0 },
        animate: {
          translateY: [0, -2, 0],
          rotate: [0, -2, 2, 0],
          transition: { duration: 0.4, ease: 'easeInOut' },
        },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
      <path d="M12 22V12" />
      <polyline points="3.29 7 12 12 20.71 7" />
      <path d="m7.5 4.27 9 5.15" />
    </motion.svg>
  );
}

export function AnimatedUsersIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <motion.path
        d="M22 21v-2a4 4 0 0 0-3-3.87"
        variants={{
          normal: { translateX: 0 },
          animate: { translateX: [2, 0], transition: { type: 'spring', stiffness: 300, damping: 18 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M16 3.13a4 4 0 0 1 0 7.75"
        variants={{
          normal: { translateX: 0 },
          animate: { translateX: [2, 0], transition: { type: 'spring', stiffness: 300, damping: 18, delay: 0.04 } },
        }}
        animate={controls}
        initial="normal"
      />
    </svg>
  );
}

export function AnimatedCpuIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { scale: 1 },
        animate: { scale: 1.06, transition: { type: 'spring', stiffness: 350, damping: 16 } },
      }}
      animate={controls}
      initial="normal"
    >
      <rect width="16" height="16" x="4" y="4" rx="2" />
      <motion.rect
        width="6"
        height="6"
        x="9"
        y="9"
        rx="1"
        variants={{
          normal: { scale: 1, opacity: 1 },
          animate: { scale: [1, 0.85, 1.05, 1], opacity: [1, 0.7, 1], transition: { duration: 0.4 } },
        }}
        animate={controls}
        initial="normal"
      />
      <path d="M15 2v2" />
      <path d="M15 20v2" />
      <path d="M2 15h2" />
      <path d="M2 9h2" />
      <path d="M20 15h2" />
      <path d="M20 9h2" />
      <path d="M9 2v2" />
      <path d="M9 20v2" />
    </motion.svg>
  );
}

export function AnimatedBotIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { rotate: 0, translateY: 0 },
        animate: { rotate: [0, -4, 4, 0], translateY: -1, transition: { duration: 0.4 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <motion.path
        d="M15 13v2"
        variants={{
          normal: { scaleY: 1 },
          animate: { scaleY: [1, 0.25, 1], transition: { duration: 0.28 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M9 13v2"
        variants={{
          normal: { scaleY: 1 },
          animate: { scaleY: [1, 0.25, 1], transition: { duration: 0.28, delay: 0.04 } },
        }}
        animate={controls}
        initial="normal"
      />
    </motion.svg>
  );
}

export function AnimatedSettingsIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { rotate: 0 },
        animate: { rotate: 90, transition: { type: 'spring', stiffness: 220, damping: 18 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </motion.svg>
  );
}

export function AnimatedPlusIcon({
  className = 'w-4 h-4',
  strokeWidth = 2,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { rotate: 0 },
        animate: { rotate: 90, transition: { type: 'spring', stiffness: 320, damping: 18 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </motion.svg>
  );
}

export function AnimatedArrowUpRightIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { translateX: 0, translateY: 0 },
        animate: { translateX: 1.5, translateY: -1.5, transition: { type: 'spring', stiffness: 360, damping: 16 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </motion.svg>
  );
}

export function AnimatedArrowDownRightIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { translateX: 0, translateY: 0 },
        animate: { translateX: 1.5, translateY: 1.5, transition: { type: 'spring', stiffness: 360, damping: 16 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="m7 7 10 10" />
      <path d="M17 7v10H7" />
    </motion.svg>
  );
}

export function AnimatedShoppingBagIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { rotate: 0, translateY: 0 },
        animate: { rotate: [0, -5, 5, 0], translateY: -1, transition: { duration: 0.36 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </motion.svg>
  );
}

export function AnimatedBuildingIcon({
  className = 'w-4 h-4',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { translateY: 0 },
        animate: { translateY: [0, -1.5, 0], transition: { duration: 0.3 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
      <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
      <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
      <path d="M10 6h4" />
      <path d="M10 10h4" />
      <path d="M10 14h4" />
      <path d="M10 18h4" />
    </motion.svg>
  );
}

export function AnimatedMenuIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
    >
      <motion.line
        x1="4"
        x2="20"
        y1="12"
        y2="12"
        variants={{
          normal: { scaleX: 1 },
          animate: { scaleX: 0.85, transition: { duration: 0.2 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.line
        x1="4"
        x2="20"
        y1="6"
        y2="6"
        variants={{
          normal: { translateY: 0 },
          animate: { translateY: -1, transition: { duration: 0.2 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.line
        x1="4"
        x2="20"
        y1="18"
        y2="18"
        variants={{
          normal: { translateY: 0 },
          animate: { translateY: 1, transition: { duration: 0.2 } },
        }}
        animate={controls}
        initial="normal"
      />
    </svg>
  );
}

export function AnimatedMessageSquareIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { scale: 1, rotate: 0 },
        animate: { scale: 1.06, rotate: [0, -4, 2, 0], transition: { duration: 0.35 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </motion.svg>
  );
}

export function AnimatedSendIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { translateX: 0, translateY: 0 },
        animate: {
          translateX: [0, 1.5, 0],
          translateY: [0, -1.5, 0],
          transition: { type: 'spring', stiffness: 320, damping: 16 },
        },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
    </motion.svg>
  );
}

export function AnimatedStoreIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { scale: 1, translateY: 0 },
        animate: { scale: 1.05, translateY: -1, transition: { type: 'spring', stiffness: 320, damping: 18 } },
      }}
      animate={controls}
      initial="normal"
    >
      <motion.path
        d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"
        variants={{
          normal: { translateY: 0 },
          animate: { translateY: -0.8, transition: { duration: 0.25 } },
        }}
        animate={controls}
        initial="normal"
      />
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
      <path d="M2 7h20" />
      <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
    </motion.svg>
  );
}

export function AnimatedVideoResourcesIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { scale: 1, translateY: 0 },
        animate: { scale: 1.05, translateY: -1, transition: { type: 'spring', stiffness: 320, damping: 18 } },
      }}
      animate={controls}
      initial="normal"
    >
      <rect width="18" height="14" x="3" y="5" rx="2" />
      <motion.polygon
        points="10 9 15 12 10 15 10 9"
        variants={{
          normal: { scale: 1 },
          animate: { scale: [1, 1.15, 1], transition: { duration: 0.35 } },
        }}
        animate={controls}
        initial="normal"
      />
    </motion.svg>
  );
}

export function AnimatedPhoneCallIcon({
  className = 'w-5 h-5',
  strokeWidth = 1.8,
  active,
  hovered,
}: AnimatedIconProps) {
  const { controls, handleMouseEnter, handleMouseLeave } = useIconAnimation(active, hovered);
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-hidden="true"
      variants={{
        normal: { rotate: 0 },
        animate: { rotate: [0, -8, 8, -4, 0], transition: { duration: 0.4 } },
      }}
      animate={controls}
      initial="normal"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      <motion.path
        d="M14.05 2a9 9 0 0 1 8 7.94"
        variants={{
          normal: { opacity: 0.85 },
          animate: { opacity: [0.3, 1, 0.85], transition: { duration: 0.35 } },
        }}
        animate={controls}
        initial="normal"
      />
      <motion.path
        d="M14.05 6A5 5 0 0 1 18 10"
        variants={{
          normal: { opacity: 0.85 },
          animate: { opacity: [0.3, 1, 0.85], transition: { duration: 0.35, delay: 0.05 } },
        }}
        animate={controls}
        initial="normal"
      />
    </motion.svg>
  );
}


