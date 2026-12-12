import { EventSchemas } from '@ag-ui/core/schemas'
import { agents, duration, routes, sample } from './simulation.js'

// One spoken line per handoff. The transfer owns its sender, recipient and clock.
const lines = {
  岗位说明: '星浦这份 AGV 调度岗，哪些是硬要求？帮我圈一下。',
  项目档案: '北岸仓有两份仿真报告，帮我跟版本记录对一遍。',
  复核清单: '帮我把把关。多少辆车、谁做的、数字怎么算，都得有证据。',
  面试方向: '这个岗很看重冲突处理。拿两辆车迎面进窄巷当开场，怎么样？',
  经历索引: '找到预约模块的提交记录了，仿真数据和测试报告也在这儿。',
  关键词: '简历里讲清楚，C# 怎么让路口一次只过一辆车，什么时候放行下一辆。',
  指标疑问: '等等，草稿里这 36% 是吞吐量，还是排队时间？',
  指标更正: '查了两份报告，是等待时间。P95 从 42 秒降到 27 秒。',
  匹配结果: '路口预约能体现冲突处理能力。现场部署是加分项，还没找到记录。',
  职责核查: '林遥负责的是预约模块，还是整套调度平台？这句我得写准。',
  试题草稿: '我想接着问，预约超时了，车还在巷子里，能放下一辆进来吗？',
  核查提示: '我也没查到现场部署记录。帮我看看草稿有没有写成现场上线。',
  试题建议: '这题好！再追问一句，两辆车同时申请，C# 里怎么保证只有一辆成功？',
  核实记录: '林遥写的是 C# 预约模块。等待时间 P95 从 42 秒降到 27 秒。',
  复核意见: '简历直接写 42 秒到 27 秒吧，前面记得加上“24 车仿真”。',
  实验条件: '面试要是问怎么比的，两版调度器跑的是同一组 24 车任务。',
  项目摘要: '我把林遥写的预约模块单独列了，路径规划写成团队协作。',
  修改要求: '把范围限定在仿真里。现场上线那句先删掉，等有记录再写。',
  简历初稿: '初稿好了。麻烦对一下个人职责、车队规模和 P95 的两个数。',
  问答提纲: '这是面试提纲，帮我看看实验条件跟简历里写的一样吗？',
  修订意见: '数字都对。再补一句“同一任务序列”，免得人家以为是任务少了。',
  证据清单: '提交记录和两份报表都附上了。现场部署这项还没有证据。',
  提纲确认: '对得上。并发申请和超时后复查占用，这两道追问都留着。',
  简历终稿: '改好了，终稿里写清了 24 辆车，两次仿真用的任务序列也相同。',
  训练卡: '三道题都放进训练卡了，还附了两次仿真的对照条件。',
  复核报告: '复核通过！简历和训练卡对齐了，可以一起给林遥看了。',
}

const toolNames = {
  任务解析: 'read_goal', 任务规划: 'plan_tasks', 岗位解析: 'parse_job',
  版本比对: 'compare_versions', 口径检查: 'check_metric', 场景编排: 'design_scenario',
  简历草拟: 'draft_resume', 数据核算: 'calculate_p95_change', 追问设计: 'draft_followup',
  岗位映射: 'map_requirements', 证据比对: 'verify_contribution', 归档: 'archive',
  简历改写: 'revise_resume', 答题提纲: 'outline_answers', 逐项复核: 'review_resume',
  交叉复核: 'cross_check', 定稿: 'finalize_resume', 训练卡: 'build_practice_card',
  最终复核: 'review_package', 汇总: 'assemble_package', 交付: 'prepare_preview',
}

function buildEvents() {
  const run = { threadId: 'agv-application', runId: 'local-replay-01' }
  const stream = [{ type: 'RUN_STARTED', timestamp: 0, ...run }]
  // AG-UI timestamps are in milliseconds relative to this deterministic replay.
  function emit(type, time, source, fields) {
    stream.push({ type, timestamp: time * 1000, rawEvent: { ...source, time }, ...fields })
  }
  function call(source, toolCallId, toolCallName, args, result, start, end, parentMessageId) {
    const parent = parentMessageId ? { parentMessageId } : {}
    emit('TOOL_CALL_START', start, source, { toolCallId, toolCallName, ...parent })
    emit('TOOL_CALL_ARGS', start, source, { toolCallId, delta: JSON.stringify(args) })
    emit('TOOL_CALL_END', start, source, { toolCallId })
    emit('TOOL_CALL_RESULT', end, source, {
      toolCallId, role: 'tool', messageId: 'result-' + toolCallId, content: result,
    })
  }

  // Delivery acknowledgements are separate from utterances. A reply at the
  // same instant as receipt follows that receipt under the stable time sort.
  for (const [index, { from, to, label, start, end }] of routes.entries()) {
    const source = { from, to, label }
    const messageId = 'handoff-' + (index + 1)
    const text = lines[label]
    if (!text) throw new Error('缺少交接对白 · ' + label)
    emit('TEXT_MESSAGE_START', start, source, { messageId, role: 'assistant' })
    emit('TEXT_MESSAGE_CONTENT', start, source, { messageId, delta: text })
    emit('TEXT_MESSAGE_END', start, source, { messageId })
    call(source, 'send-' + (index + 1), 'send_message',
      { from: agents[from].name, to: agents[to].name, message: text },
      agents[to].name + '已收到' + label, start, end, messageId)
  }

  for (const [from, state] of sample(duration).states.entries()) {
    for (const [index, { time, title, tool, detail }] of state.logs.entries()) {
      if (tool === '发送' || tool === '接收') continue
      const source = { from, to: null, label: title, tool }
      call(source, 'work-' + from + '-' + index, toolNames[tool] ?? 'run_task',
        { agent: agents[from].name, task: title }, detail, time, time)
    }
  }
  stream.push({ type: 'RUN_FINISHED', timestamp: duration * 1000, ...run })
  return stream.sort((a, b) => a.timestamp - b.timestamp)
}

const check = item => EventSchemas.parse(item)
export const events = buildEvents().map(check)
// These CUSTOM names are private to this demo. No agent server is contacted.
export function cardEvents(messages) {
  return messages.map(value => check({
    type: 'CUSTOM', name: 'cove.a2ui.render', value, timestamp: 23000,
    rawEvent: { from: 2, to: 'user', label: '展示证据卡', time: 23 },
  }))
}
export function interactionEvents(actions) {
  const out=[]
  for (const { time, msg } of actions) {
    const timestamp = time*1000
    const approved = msg.action.name === 'acceptCorrection'
    out.push(check({type:'CUSTOM', timestamp, name:'cove.a2ui.action', value:msg,
      rawEvent:{time, from:'user', to:approved?3:2, label:approved?'采用更正':'查看对照'}}))
    if (approved) {
      const reply = {timestamp, messageId:'local-claude-ack',rawEvent:{from:3,to:'user',label:'确认更新草稿',time}}
      out.push(check({...reply,type:'TEXT_MESSAGE_START',role:'assistant'}),
        check({...reply,type:'TEXT_MESSAGE_CONTENT',delta:'改好了。我在模拟草稿里写了“24 车仿真，路口等待时间 P95 从 42 秒降到 27 秒”，把吞吐量那句删了。'}),
        check({...reply,type:'TEXT_MESSAGE_END'}))
    }
  }
  return out
}

// Reconstruct the dialogue from AG-UI events once. No independent UI clock or
// duplicate "received" message, even when multiple calls overlap or a user seeks.
function collectMessages(stream) {
  const messages = new Map(), calls = new Map()
  for (const event of stream) {
    if (event.type === 'TEXT_MESSAGE_START') {
      const { from, to } = event.rawEvent
      messages.set(event.messageId, {
        id: event.messageId, from, to, time: event.timestamp / 1000, text: '', events: [],
      })
    }
    if (event.type === 'TOOL_CALL_START' && event.parentMessageId) {
      calls.set(event.toolCallId, event.parentMessageId)
    }
    const line = messages.get(event.toolCallId ? calls.get(event.toolCallId) : event.messageId)
    if (!line) continue
    if (event.type === 'TEXT_MESSAGE_CONTENT') line.text += event.delta
    line.events.push(event)
  }
  return [...messages.values()]
}

const dialogue = collectMessages(events)

export function transcript(time = 0, extra = []) {
  const cutoff = (Number(time) || 0) * 1000
  const visible = []
  for (const line of dialogue) {
    if (line.time * 1000 > cutoff) break
    visible.push({ ...line, events: line.events.filter(e => e.timestamp <= cutoff) })
  }
  if (extra.length) {
    visible.push(...collectMessages(extra.filter(e=>e.timestamp<=cutoff)))
    visible.sort((a,b)=>a.time-b.time)
  }
  return visible
}
