import { motion } from 'framer-motion'
import type { UserWrapData } from '../../data/schema'
import type { Content } from '../../engine/registry'
import { acts } from '../../config'
import { registry } from '../../engine/registry'
import { artURL } from '../../fx/Art'
import { morph } from './Type'

export function Podium({ rows, still }: { rows: NonNullable<Content['rows']>; still: boolean }) {
  return <section className="podium" aria-label="Top three restaurants">
    {rows.map(({name,visits},i)=><motion.div layoutId={!still && i===0?'winner':undefined}
      transition={morph} layout="position" className={`rank rank-${i+1}`} key={name}>
      <span className="rank-index">0{i+1}</span>
      <strong>{name}</strong>
      <span className="rank-count">{visits} visits</span>
    </motion.div>)}
  </section>
}

export function PersonaSeal({still,serial,dock=false}: {still:boolean;serial:string;dock?:boolean}) {
  return <motion.div layoutId={still ? undefined : 'persona-id'} transition={morph}
    className={`persona-seal ${dock?'seal-docked':''}`} aria-hidden>
    {dock ? <img src={artURL('persona')} alt="" /> : null}
    <span className="seal-label">DISTRICT ID</span>
    <span className="seal-serial">{serial}</span>
  </motion.div>
}

export function Summary({data,still}: {data:UserWrapData;still:boolean}) {
  const rows = [
    [5,'Dining',data.dining?.visits,'dinners out'],
    [13,'Movies',data.movies?.count,'movies'],
    [19,'Shopping',data.shopping?.visits,'shopping trips'],
    [23,'Play',data.play?.hours,'hours on court'],
    [28,'Events',data.events?.count,'events'],
    [32,'Salon',data.salon?.sessions,'salon sessions'],
  ] as const
  return <div className="summary-content">
    <header><span>District Rewind ’26</span><span>✦</span></header>
    <div className="summary-year chrome">2026</div>
    <PersonaSeal still={still} serial={data.finale.serial} dock />
    <h1>{data.finale.persona}</h1>
    <div className="summary-facts">
      <div><span>Going-out age</span><strong>{data.identity.goingOutAge}</strong></div>
      <div><span>Food city</span><strong>{data.identity.foodCity}</strong></div>
    </div>
    <div className="summary-lobs">
      {rows.filter(([id])=>registry[id].showIf(data)).map(([id,label,value,unit])=>
        <div key={id} style={{borderColor:acts[registry[id].act-1].color}}>
          <span className="sr-only">{label}</span><strong>{value}</strong><span>{unit}</span>
        </div>)}
    </div>
  </div>
}
