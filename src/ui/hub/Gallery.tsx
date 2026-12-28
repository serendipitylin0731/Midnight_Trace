import { useState } from 'react'
import { Costumes, useLook } from '../Look'
import { appearance } from '../appearance'
import { ChevronLeft, ChevronRight, Shield, Zap } from 'lucide-react'
import { organizations, roleIds, roles } from '../../game/roles'
import { abilities, skillChoices } from '../../game/abilities'
import { Dialog, Face, pad, teamName } from '../shared'
import { Showcase } from '../Showcase'
import type { Heroes } from './heroes'
import type { HubState } from './Kit'
import './gallery.css'

const ids = [...roleIds('runner'), ...roleIds('hunter')]
export function Gallery({
  start,
  close,
  tryOn,
  go,
  heroes,
}: {
  start: string
  tryOn?: string
  close: () => void
  go: HubState['go']
  heroes: Heroes
}) {
  const [position, move] = useState(ids.indexOf(start))
  const [selected, choose] = useState(0)
  const id = ids[position],
    hero = roles[id],
    org = organizations[hero.org]
  const current = useLook(id)
  const look = id === start && tryOn ? appearance(id, tryOn) : current
  const unit = heroes.units[id]
  const skills = skillChoices(id).map((k) => abilities[k])
  function switchRole(by: number) {
    move((i) => (i + by + ids.length) % ids.length)
    choose(0)
  }
  return (
    <Costumes.Provider value={{ [id]: look.variant ?? '' }}>
      <Dialog
        wide
        title={'特员展台 · ' + look.name}
        close={close}
        actions={
          <span className="figure-number">
            {pad(position + 1)} / {ids.length}
          </span>
        }
      >
        <section
          className="scroll-inner gallery"
          style={{ '--team-accent': org.color } as React.CSSProperties}
        >
          <div className="model-stage">
            <Showcase role={id} display />
            <button className="model-prev" onClick={() => switchRole(-1)} aria-label="上一名角色">
              <ChevronLeft />
            </button>
            <button className="model-next" onClick={() => switchRole(1)} aria-label="下一名角色">
              <ChevronRight />
            </button>
          </div>
          <section className="figure-info">
            <div className="figure-head">
              <Face id={id} />
              <span>
                <b>
                  {hero.name} · {unit ? 'Lv.' + unit.level : '未拥有'}
                </b>
                <small>
                  {teamName[hero.side]}　/　{org.name}
                </small>
              </span>
              <button className="figure-link" onClick={() => go('closet', 'portrait-' + id)}>
                头像
                <ChevronRight size={14} />
              </button>
            </div>
            <h3>
              <Shield size={16} />
              被动　{hero.skill}
            </h3>
            <p>{hero.desc}</p>
            <h3>
              <Zap size={16} />
              主动技能{' '}
              <small>
                已解锁 {unit?.level ?? 0} / {skills.length}
              </small>
            </h3>
            <div className="skill-samples">
              {skills.map((skill, i) => (
                <button key={skill.id} aria-pressed={i === selected} onClick={() => choose(i)}>
                  {i + 1} 级 · {skill.name}
                </button>
              ))}
            </div>
            <p>
              <b>冷却 {skills[selected].cooldown} 轮　</b>
              {skills[selected].desc}
            </p>
            <button className="gallery-to-hero" onClick={() => go('heroes', id)}>
              {unit ? '查看养成与升级' : '查看招募方式'}
              <ChevronRight size={15} />
            </button>
          </section>
        </section>
      </Dialog>
    </Costumes.Provider>
  )
}
