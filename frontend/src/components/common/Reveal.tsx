import type { PropsWithChildren, ElementType } from "react";
import { useReveal } from "../../lib/useReveal";

interface Props {
  as?: ElementType;
  delay?: number;
  className?: string;
}

export function Reveal({ as: Tag = "div", delay = 0, className = "", children }: PropsWithChildren<Props>) {
  const { ref, visible } = useReveal<HTMLElement>();
  return (
    <Tag
      ref={ref}
      className={`reveal${visible ? " reveal--visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
