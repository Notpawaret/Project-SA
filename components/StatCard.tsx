import React from 'react';

type Props = {
  title: string;
  value: React.ReactNode;
  delta?: string;
  icon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
};

export default function StatCard({ title, value, delta, icon, className = '', style }: Props) {
  return (
    <div className={className} style={{ background: 'linear-gradient(180deg,#b2463a,#8a2b22)', color: '#fff', padding: 14, borderRadius: 12, minWidth: 180, boxShadow: '0 8px 20px rgba(0,0,0,0.12)', ...style }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 12, opacity: 0.95 }}>{title}</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
        </div>
        <div style={{ fontSize: 12 }}>{delta}</div>
      </div>
    </div>
  );
}
