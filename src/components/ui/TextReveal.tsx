"use client";

import React from "react";
import { motion } from "framer-motion";
import { useMotionSettings } from "./MotionContext";

interface TextRevealProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  delay?: number;
  mode?: "chars" | "words";
}

export function TextReveal({
  text,
  as: Tag = "h2",
  className = "",
  delay = 0,
  mode = "chars",
}: TextRevealProps) {
  const { reducedMotion } = useMotionSettings();

  if (reducedMotion) {
    return <Tag className={className}>{text}</Tag>;
  }

  const words = text.split(" ");

  if (mode === "words") {
    return (
      <Tag className={className} aria-label={text}>
        {words.map((word, idx) => (
          <span key={`${word}-${idx}`} className="inline-block overflow-hidden align-bottom mr-[0.26em]">
            <motion.span
              className="inline-block"
              initial={{ y: "105%", opacity: 0 }}
              whileInView={{ y: "0%", opacity: 1 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{
                duration: 0.65,
                delay: delay + idx * 0.045,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {word}
            </motion.span>
          </span>
        ))}
      </Tag>
    );
  }

  let charCounter = 0;

  return (
    <Tag className={className} aria-label={text}>
      {words.map((word, wIdx) => (
        <span key={`${word}-${wIdx}`} className="inline-block whitespace-nowrap mr-[0.26em]">
          {word.split("").map((char, cIdx) => {
            const currentIndex = charCounter++;
            return (
              <motion.span
                key={`${char}-${cIdx}`}
                aria-hidden="true"
                className="inline-block"
                initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
                whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{
                  duration: 0.45,
                  delay: delay + currentIndex * 0.016,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {char}
              </motion.span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}
