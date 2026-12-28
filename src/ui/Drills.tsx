import { TacticalChart } from './TacticalChart'
import { useMemo, useState } from 'react'
import { ArrowRight, ArrowRightLeft, Check, EyeOff, RadioTower, RotateCcw, TrainFront } from 'lucide-react'
import { roles } from '../game/roles'
import { Face } from './shared'
import { practiceBoard, trialScore, type FinalStatus } from './lessonRules'
import './drills.css'

type Drill = ReturnType<typeof practiceBoard>
type Lesson = { example: Drill; next: () => void }
const stages = ['途中换线', '区域扫描', '撤离结算']

function Ride({ example, next }: Lesson) {
  const [pass, setPass] = useState(false)
  const [done, finish] = useState(false)
  const trip = pass ? example.express : example.regular
  const [first, second] = trip.legs
  const left = example.points - trip.cost
  return (
    <>
      <h3>用 {example.points} 点从人民广场到豫园</h3>
      <p>你已在 2 号线上。从南京东路换乘 10 号线，试试用一张牌省下换乘费。</p>
      <div className={'trial-rail' + (done ? ' arrived' : '')}>
        <div className="trial-lines">
          <span>2 号线</span>
          <span>10 号线</span>
          <i>
            <Face id="swift" />
          </i>
        </div>
        <div className="trial-stops">
          {[first.from, first.to, second.to].map((name, i) => (
            <div key={name}>
              <b>{name}</b>
              <small>{i === 0 ? '出发' : i === 1 ? '站内换乘' : done ? '已抵达' : '目的地'}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="trial-bill" aria-live="polite">
        <span>乘车 {first.ride}</span>
        <span className={pass ? 'free' : ''}>换乘 {second.transfer}</span>
        <span>乘车 {second.ride}</span>
        <b>
          {trip.cost} / {example.points} 点
        </b>
      </div>
      <p>
        {done
          ? '已抵达豫园。再次乘车时，你所在的线路已变成 10 号线。'
          : left < 0
            ? '还差 ' + -left + ' 点。点下方的换乘卡，看看总价。'
            : '首次付费换乘免费。两段车程可在一次行动中走完。'}
      </p>
      <div className="trial-actions">
        {done ? (
          <button
            className="minor"
            onClick={() => {
              finish(false)
              setPass(false)
            }}
          >
            <RotateCcw />
            重试
          </button>
        ) : (
          <button
            className={'trial-pass' + (pass ? ' checked' : '')}
            aria-pressed={pass}
            onClick={() => setPass(!pass)}
          >
            {pass ? <Check /> : <ArrowRightLeft />}
            {pass ? '已用换乘卡' : '使用换乘卡'}
          </button>
        )}
        <button className="primary" disabled={left < 0} onClick={done ? next : () => finish(true)}>
          {done ? (
            <>
              体验探测
              <ArrowRight />
            </>
          ) : (
            <>
              <TrainFront />
              确认行程
            </>
          )}
        </button>
      </div>
    </>
  )
}
function Scan({ example, next }: Lesson) {
  const [hidden, cloak] = useState(false)
  const [decoy, place] = useState(false)
  const [center, select] = useState('豫园')
  const [done, finish] = useState(false)
  const result = example.scan(center, hidden, decoy)
  return (
    <>
      <h3>同一片区域，真假信号如何变化？</h3>
      <p>追方在静安寺，可在蓝环标出的 5 站内放圈。飞影在豫园，另一位逃方在范围外的花桥。试试隐身和假人。</p>
      <div className="lesson-map">
        <TacticalChart
          map={example.map}
          options={Object.keys(example.map.stations)}
          exits={[]}
          meetings={[]}
          pins={[
            { station: '静安寺', color: '#ff808a', label: '追' },
            { station: '豫园', color: '#4af8cb', label: hidden ? '隐' : '人' },
            ...(decoy ? [{ station: '南京东路', color: '#ff9ee0', label: '假' }] : []),
          ]}
          scope={example.scope}
          area={result.area}
          target={center}
          accent="#5ff4cf"
          focus={['豫园', '南京东路']}
          pick={(n) => {
            select(n)
            finish(false)
          }}
          scanning
          showCoverage
        />
      </div>
      <div className="trial-signals">
        <b>{result.block || (done ? result.report?.count + ' 个信号' : '预览 · ' + center)}</b>
        <button
          aria-pressed={hidden}
          onClick={() => {
            cloak(!hidden)
            finish(false)
          }}
        >
          <EyeOff size={14} />
          {hidden ? '关闭隐身' : '开启隐身'}
        </button>
        <button
          aria-pressed={decoy}
          onClick={() => {
            place(!decoy)
            finish(false)
          }}
        >
          {decoy ? '收回假人' : '放置假人'}
        </button>
        <p aria-live="polite">
          {done
            ? '已用完整行动和 3 点情报，剩余 ' +
              result.energy +
              ' 点。全队第 ' +
              result.next +
              ' 轮起可再扫。'
            : '第 2 轮，团队有 7 点情报。小圈扫描消耗 3 点，并放弃本次全部移动。'}
        </p>
      </div>
      <div className="trial-actions">
        <button
          className="minor"
          onClick={() => {
            select('豫园')
            finish(false)
            place(false)
            cloak(false)
          }}
        >
          <RotateCcw />
          重试
        </button>
        <button className="primary" disabled={!!result.block} onClick={done ? next : () => finish(true)}>
          {done ? (
            <>
              体验结算
              <ArrowRight />
            </>
          ) : (
            <>
              <RadioTower />
              确认扫描
            </>
          )}
        </button>
      </div>
    </>
  )
}
const finishTypes: FinalStatus[] = ['撤离', '被捕', '滞留']
function Results({ next }: Lesson) {
  const [n, size] = useState(3)
  const [end, set] = useState<FinalStatus[]>(['撤离', '被捕', '滞留', '被捕'])
  const result = trialScore(end.slice(0, n))
  const label = { runner: '逃方获胜', hunter: '追方获胜', draw: '双方平局' }
  return (
    <>
      <h3>有一名队员撤离，够了吗？</h3>
      <p>点队员来切换撤离、被捕和滞留。试着让逃方获胜，再用偶数名队员打成平局。</p>
      <div className="trial-count">
        <span>逃方人数</span>
        <div className="segments">
          {[2, 3, 4].map((k) => (
            <button key={k} className={k === n ? 'on' : ''} aria-pressed={k === n} onClick={() => size(k)}>
              {k} 人
            </button>
          ))}
        </div>
      </div>
      <div className="trial-people">
        {['swift', 'guide', 'crane', 'lucky'].slice(0, n).map((id, i) => (
          <button
            key={id}
            data-end={end[i]}
            onClick={() =>
              set(end.map((v, j) => (i === j ? finishTypes[(finishTypes.indexOf(v) + 1) % 3] : v)))
            }
          >
            <Face id={id} />
            <span>{roles[id].name}</span>
            <b>{end[i]}</b>
          </button>
        ))}
      </div>
      <div className="trial-result" aria-live="polite">
        <b className={result.winner}>
          {label[result.winner]} · {result.grade}
        </b>
        <b>
          {result.escaped} / {n} 人撤离
        </b>
      </div>
      <p>撤离过半即获胜。当前至少需要 {result.majority} 人撤离。末轮结束后，滞留者没有完成撤离。</p>
      <div className="trial-actions">
        <button className="primary" onClick={next}>
          <Check />
          完成练习
        </button>
      </div>
    </>
  )
}
export function Drills({ finish }: { finish: () => void }) {
  const [stage, select] = useState(0)
  const example = useMemo(practiceBoard, [])
  const Content = [Ride, Scan, Results][stage]
  return (
    <div key={stage} className="scroll-inner guide trials">
      <div className="trial-nav">
        {stages.map((label, i) => (
          <button key={label} aria-pressed={stage === i} onClick={() => select(i)}>
            <b>0{i + 1}</b>
            {label}
          </button>
        ))}
      </div>
      <Content example={example} next={stage === 2 ? finish : () => select(stage + 1)} />
      <small>浦江纵横 · 全网追逃练习　不影响对局或城市履历</small>
    </div>
  )
}
