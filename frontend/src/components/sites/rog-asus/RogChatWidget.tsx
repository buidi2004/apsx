"use client";

import dynamic from "next/dynamic";

const RogChatWidgetClient = dynamic(() => import("./RogChatWidgetClient"), {
  ssr: false,
});

export default function RogChatWidget(props: { variant?: "search" | "greeting" }) {
  return <RogChatWidgetClient {...props} />;
}
