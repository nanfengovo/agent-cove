import {
  ActionMessageSchema, AgentToRendererMessageSchema, basicCatalog,
  effect, getValue, MessageProcessor, NodeResolver, STRICT_VALIDATION,
} from '@a2ui/web_core/v1_0';

const surfaceId = 'evidence24';
const version = '1.0';
const before = 42, after = 27;
const reduction = ((before - after) * 100 / before).toFixed(1);
const context = { vehicles: 24, metric: 'wait_p95_s', before, after, reductionPct: Number(reduction) };
const path = key => ({ '@path': '/' + key });
const text = (id, value) => ({ component: 'Text', id, text: value });
const row = (id, ...children) => ({ component: 'Row', id, children });
const column = (id, ...children) => ({ component: 'Column', id, children });
const button = (id, name, variant) => ({
  component: 'Button', id, variant, child: id + 'Label',
  action: { event: { name, context: { ...context, expanded: path('expanded') } } },
});

function updateData(accepted, expanded) {
  return {
    version,
    updateDataModel: {
      surfaceId,
      value: {
        expanded, accepted,
        review: accepted ? '已采用' : '待确认',
        explanation: accepted
          ? '文案已改为「P95 等待时间下降 35.7%」。'
          : '缩短的是等待时间，不能据此推算吞吐量。',
        compareLabel: expanded ? '收起对照' : '看原始对照',
        acceptLabel: accepted ? '已采用更正' : '采用更正',
      },
    },
  };
}

// The same wire messages are used by the inspector and the renderer.
export const evidenceMessages = [
  { version, createSurface: { surfaceId, catalogId: basicCatalog.id } },
  {
    version,
    updateComponents: {
      surfaceId,
      components: [
        { component: 'Card', id: 'root', child: 'body' },
        column('body', 'heading', 'metric', 'explanation', 'raw', 'actions'),
        row('heading', 'title', 'review'),
        text('title', '24 车仿真 · P95 等待时间'),
        text('review', path('review')),
        row('metric', 'before', 'arrow', 'after', 'drop'),
        text('before', before + ' s'), text('arrow', '→'), text('after', after + ' s'),
        text('drop', '↓ ' + reduction + '%'),
        text('explanation', path('explanation')),
        column('raw', 'original', 'adjusted', 'formula'),
        row('original', 'oldLabel', 'oldBar', 'oldValue'),
        text('oldLabel', '优化前'), text('oldBar', ''), text('oldValue', before + ' 秒'),
        row('adjusted', 'newLabel', 'newBar', 'newValue'),
        text('newLabel', '优化后'), text('newBar', ''), text('newValue', after + ' 秒'),
        text('formula', '等待降幅 = (42 − 27) ÷ 42 ≈ 35.7%'),
        row('actions', 'compare', 'accept'),
        button('compare', 'toggleEvidence', 'default'), text('compareLabel', path('compareLabel')),
        button('accept', 'acceptCorrection', 'primary'), text('acceptLabel', path('acceptLabel')),
      ],
    },
  },
  updateData(false, false),
];

const styles = `
.cove-evi {box-sizing:border-box;width:100%;min-width:0;color:#134b50;background:linear-gradient(136deg,#f0fcf9,#fbfefd 82%);border:1px solid #b6e1d7;border-radius:16px;box-shadow:0 2px 5px #184f4d08;overflow-wrap:anywhere;font:inherit;font-size:13px;line-height:1.45;letter-spacing:0;user-select:text;font-variant-numeric:tabular-nums}
.cove-evi *{box-sizing:border-box}
.cove-evi [hidden]{display:none!important}
.cove-evi .ev-body{display:flex;flex-direction:column;gap:8px;padding:13px}
.cove-evi .ev-row{display:flex;align-items:center;gap:8px}
.cove-evi .ev-heading{justify-content:space-between;font-size:12px;font-weight:650}
.cove-evi .ev-review{color:#706035;background:#faf3df;border-radius:6px;font-size:11px;padding:2px 7px;white-space:nowrap}
.cove-evi .ev-metric{font-size:24px;line-height:1.25;font-weight:700;gap:10px}
.cove-evi .ev-before{color:#567477;font-weight:500}
.cove-evi .ev-arrow{font-size:19px;font-weight:400;color:#5b8788}
.cove-evi .ev-drop,.cove-evi[data-accepted=true] .ev-review{background:#d8f4e9;color:#096551}
.cove-evi .ev-drop{margin-left:auto;border-radius:8px;padding:4px 8px;font-size:14px;white-space:nowrap}
.cove-evi .ev-explanation{font-size:12px;color:#3d6164}
.cove-evi .ev-raw{display:grid;gap:5px;font-size:12px;padding:10px 0 7px;border-block:1px solid #d9eee8}
.cove-evi .ev-raw .ev-row{display:grid;grid-template-columns:3.1em 1fr 3em}
.cove-evi .ev-oldBar,.cove-evi .ev-newBar{height:7px;border-radius:6px;background:#90b2b2}
.cove-evi .ev-newBar{background:#129789;width:${100*after/before}%}
.cove-evi .ev-formula{color:#46686a;margin-top:3px}
.cove-evi .ev-actions{margin-top:3px}
.cove-evi .ev-actions button{display:flex;align-items:center;justify-content:center;min-height:35px;border:1px solid #c5dfd9;border-radius:10px;min-width:0;flex:1;padding:6px 4px;background:#fff;color:#205c5f;font:inherit;font-size:12px;font-weight:650;cursor:pointer}
.cove-evi .ev-actions button:hover{background:#e0f6ef}
.cove-evi .ev-actions .ev-accept{background:#08786a;border-color:#08786a;color:white}
.cove-evi .ev-actions .ev-accept:hover{background:#026259}
.cove-evi .ev-actions .ev-accept:disabled{cursor:default;color:#106958;border-color:#dbf4ea;background:#dbf4ea}
.cove-evi button:focus-visible{outline:2px solid #0c7067;outline-offset:2px}
@media(pointer:coarse){.cove-evi .ev-actions button{min-height:44px}}
`;

// This demo only hosts the five Basic Catalog component types used above.
// Dynamic text stays a text node. Button closures are created by NodeResolver.
const tags = new Map([['Card','section'],['Column','div'],['Row','div'],['Text','span'],['Button','button']]);
export function mountEvidence(element, { accepted = false, onAccept, onEvent, messages = evidenceMessages } = {}) {
  let expanded = false, destroyed = false;
  const processor = new MessageProcessor([basicCatalog], undefined, {
    version, validationConfig: STRICT_VALIDATION, unifiedOutbound: true,
    outboundListener(message) {
      if (destroyed) return;
      const envelope = ActionMessageSchema.parse(message);
      const { name, surfaceId: source, sourceComponentId: id } = envelope.action;
      if (source !== surfaceId) return;
      if (name === 'toggleEvidence' && id === 'compare') expanded = !expanded;
      else if (name === 'acceptCorrection' && id === 'accept' && !accepted) accepted = true;
      else return;
      sync();
      onEvent?.(envelope);
      if (name === 'acceptCorrection') onAccept?.();
    },
  });
  const process = message => processor.processMessages(AgentToRendererMessageSchema.parse(message));
  for (const message of messages) process(message);
  const resolver = new NodeResolver(processor.getSurface(surfaceId));
  const nodes = new Map(), stop = [];
  function render(node) {
    const tag = tags.get(node.type);
    if (!tag || node.state !== 'resolved') throw new Error('不支持的证据组件');
    const dom = document.createElement(tag);
    const props = getValue(node.props);
    nodes.set(node.componentId, dom);
    dom.className = 'ev-' + node.componentId;
    if (node.type === 'Row') dom.classList.add('ev-row');
    if (node.type === 'Text') {
      stop.push(effect(() => { dom.textContent = getValue(node.props).text.value; }));
    }
    if (node.type === 'Button') {
      dom.type = 'button';
      dom.onclick = () => { if (!destroyed && !dom.disabled) getValue(node.props).action(); };
    }
    for (const child of props.children ?? (props.child ? [props.child] : [])) dom.append(render(child));
    return dom;
  }
  const style = document.createElement('style');
  style.textContent = styles;
  const card = render(getValue(resolver.rootNode));
  card.classList.add('cove-evi');
  card.setAttribute('aria-label','24 车仿真证据核对');
  nodes.get('explanation').setAttribute('aria-live','polite');
  const raw = nodes.get('raw');
  raw.id = 'raw-' + getValue(resolver.rootNode).id;
  nodes.get('compare').setAttribute('aria-controls',raw.id);
  function sync() {
    process(updateData(accepted, expanded));
    card.dataset.accepted = String(accepted);
    nodes.get('accept').disabled = accepted;
    nodes.get('compare').setAttribute('aria-expanded', String(expanded));
    raw.hidden = !expanded;
  }
  sync();
  element.replaceChildren(style,card);
  return () => {
    if (destroyed) return;
    destroyed = true;
    stop.forEach(fn => fn());
    resolver.dispose();
    processor.dispose();
    card.remove();
    style.remove();
  };
}
