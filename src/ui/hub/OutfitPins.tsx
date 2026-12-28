import { roles } from '../../game/roles'
import type { HubState } from './Kit'

export function OutfitPins({ hub, id, variant = '' }: { hub: HubState; id: string; variant?: string }) {
  const {
    profile: { items, heroes },
  } = hub
  if (!heroes.units[id] || (variant && !items.owned.includes(variant))) return null
  const displayed = items.showcase === id && items.lobbyLook === variant
  const avatar = items.equipped.avatar === 'portrait-' + id && items.avatarLook === variant
  function pin(type: 'showcase' | 'avatar') {
    const { before, next } = hub.apply({ type, id, look: variant })
    if (next.items !== before.items)
      hub.note(roles[id].name + (type === 'showcase' ? '已设为大厅看板' : '已设为头像'))
  }
  return (
    <>
      <button className="standby-access" disabled={displayed} onClick={() => pin('showcase')}>
        {displayed ? '当前看板' : '设为大厅看板'}
      </button>
      <button className="avatar-access" disabled={avatar} onClick={() => pin('avatar')}>
        {avatar ? '当前头像' : '设为头像'}
      </button>
    </>
  )
}
