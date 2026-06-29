import { motion } from 'framer-motion';

// Shimmering placeholder blocks shown while a panel generates.
const SHAPES = [
  { h: 78, w: '100%' },
  { h: 96, w: '100%' },
  { h: 150, w: '100%' },
];

export function Skeleton() {
  return (
    <div className="screen">
      {SHAPES.map((s, i) => (
        <motion.div
          key={i}
          className="skeleton"
          style={{ height: s.h, width: s.w }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08, type: 'spring', stiffness: 320, damping: 32 }}
        />
      ))}
    </div>
  );
}
