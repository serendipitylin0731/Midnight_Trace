import { BookOpenText, Cpu, TicketCheck, Layers3 } from 'lucide-react'
import type { Supplies } from './heroes'
export function PassIcon() {
  return <TicketCheck className="pass-symbol" size={20} strokeWidth={2.4} aria-hidden />
}
export function Loot({
  value,
  labels = false,
}: {
  value: Partial<Supplies> & { copies?: number }
  labels?: boolean
}) {
  return (
    <span className="resource-row">
      {!!value.copies && (
        <span title="同名英雄卡">
          <Layers3 />
          {labels && '同名卡 '}×{value.copies}
        </span>
      )}
      {!!value.tickets && (
        <span title="招募券">
          <PassIcon />
          {labels && '招募券 '}×{value.tickets}
        </span>
      )}
      {!!value.manuals && (
        <span title="训练手册">
          <BookOpenText className="book-symbol" />
          {labels && '手册 '}×{value.manuals}
        </span>
      )}
      {!!value.chips && (
        <span title="进阶芯片">
          <Cpu className="chip-symbol" />
          {labels && '芯片 '}×{value.chips}
        </span>
      )}
    </span>
  )
}
