import {readFileSync,writeFileSync} from 'node:fs';
import {DocumentModel} from './domain/Document.ts';
import {ShapeFactory} from './domain/ShapeFactory.ts';
import {GroupShape} from './domain/GroupShape.ts';
import {SvgCodec} from './io/SvgCodec.ts';
import {History,MutationCommand} from './commands/Command.ts';
import type {Shape} from './domain/Shape.ts';
import type {Command, ExtensionRegistrar, ExtensionPlugin, CommandContext, PluginDefinition, PluginEnvironment} from './extensions/Contracts.ts';
import {ExtensionHost} from './extensions/ExtensionHost.ts';
import {BuiltinShapePlugin} from './extensions/BuiltinShapePlugin.ts';
import {BuiltinSupportPlugin} from './extensions/BuiltinSupportPlugin.ts';
import {applyAttribute} from './extensions/AttributeDispatcher.ts';
import {renderTree} from './rendering/TreeRenderer.ts';

export function createApplication(plugins: readonly (ExtensionPlugin | PluginDefinition)[] = [], environment?: PluginEnvironment) {
let doc:DocumentModel|undefined;
const history=new History(); const extensions=new ExtensionHost(); let ioBlocked=false;
const HELP=`init [w] [h]\nread <file.svg>\nsave [file.svg]\ncanvas [w] [h]\ncreate <type> <id> [params...] [in <containerId>]\ndelete <id>\nmove <id> <dx> <dy>\nscale <id> <factor>\nset <id> <attr> <value>\ngroup <newGid> <id1> <id2>...\nungroup <gid>\naddto <gid> <id>\nfront <id>\nback <id>\ntree [id]\nshow <id>\nundo\nredo\nhelp`;
extensions.activate(new BuiltinShapePlugin());
extensions.activate(new BuiltinSupportPlugin([]));
const factory=new ShapeFactory(extensions); const codec=new SvgCodec(factory);

function tokenize(line:string):{args:string[];quoted:boolean[]}{
  const args:string[]=[],quoted:boolean[]=[];
  const re=/"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|(\S+)/g;
  let match:RegExpExecArray|null;
  while((match=re.exec(line))){args.push((match[1]??match[2]??match[3]).replace(/\\(["'\\])/g,'$1'));quoted.push(match[3]===undefined);}
  return {args,quoted};
}
function need():DocumentModel{if(!doc)throw new Error("no document. use 'init' or 'read' first");return doc;}
function num(s:string|undefined,name:string):number{const n=Number(s);if(!Number.isFinite(n))throw new Error(`${name} must be a finite number`);return n;}
function edit<T>(operation:(d:DocumentModel)=>string):string{const d=need();const result=history.execute(new MutationCommand(operation),d);ioBlocked=false;extensions.notifyDocument({kind:'changed',document:d});return result;}
function shape(d:DocumentModel,id:string):Shape{const s=d.find(id);if(!s||id==='__root')throw new Error(`no such shape: ${id}`);return s;}

function executeBuiltin(a:string[],context:CommandContext):string|undefined{
  if(!a.length)return;const cmd=a[0].toLowerCase();
  if(cmd==='help')return extensions.commandsList().map(command=>command.help).join('\n');
  if(cmd==='init'){if(a.length>3)throw new Error('init accepts at most width and height');const w=a[1]?num(a[1],'width'):800,h=a[2]?num(a[2],'height'):600;if(w<=0||h<=0)throw new Error('canvas dimensions must be positive');doc=new DocumentModel(w,h);ioBlocked=true;history.block();extensions.notifyDocument({kind:'initialized',document:doc});return `canvas ${w}x${h} created`;}
  if(cmd==='read'){if(a.length!==2)throw new Error('read requires one file path');const file=a[1];try{const parsed=codec.parse(readFileSync(file,'utf8'),file);doc=parsed.document;ioBlocked=true;history.block();extensions.notifyDocument({kind:'loaded',document:doc});return [...parsed.warnings,`read ${file} (${doc.count()} elements)`].join('\n');}catch(e){if((e as Error).message.startsWith('cannot read'))throw e;throw new Error(`cannot read file: ${file} (${(e as Error).message})`);}}
  if(cmd==='save'){if(a.length>2)throw new Error('save accepts at most one file path');const d=need(),file=a[1]??d.path;if(!file)throw new Error('save requires a file');try{writeFileSync(file,codec.serialize(d),'utf8');d.path=file;ioBlocked=true;history.block();extensions.notifyDocument({kind:'saved',document:d});return `saved to ${file} (${d.count()} elements)`;}catch{throw new Error(`cannot write file: ${file}`);}}
  if(cmd==='canvas'){const d=need();if(a.length===1)return `canvas ${d.width}x${d.height}`;if(a.length!==3)throw new Error('canvas requires both width and height');const w=num(a[1],'width'),h=num(a[2],'height');if(w<=0||h<=0)throw new Error('canvas dimensions must be positive');d.width=w;d.height=h;ioBlocked=true;history.block();extensions.notifyDocument({kind:'changed',document:d});return `canvas ${w}x${h}`;}
  const d=need();
  if(cmd==='create'){const type=a[1],id=a[2];if(!type||!id)throw new Error('create requires type and id');const at=a[a.length-2]==='in'&&!context.quotedArguments?.at(-2)?a.length-2:-1;if(a[a.length-1]==='in'&&!context.quotedArguments?.at(-1))throw new Error('in requires a container id');const params=a.slice(3,at<0?undefined:at);const parentId=at<0?undefined:a[at+1];const parent=parentId?shape(d,parentId):d.root;if(!parent.isContainer())throw new Error(`not a container: ${parentId}`);const created=factory.create(type,id,params);return edit(doc=>{doc.add(created,parent as GroupShape);return parentId?`${created.type}#${created.id} created in g#${parentId}`:`${created.type}#${created.id} created`;});}
  if(cmd==='delete'){const id=a[1];return edit(d=>{const s=shape(d,id),p=s.parent as GroupShape;p.removeChild(s);d.unregister(s);return `${s.type}#${id} deleted`;});}
  if(cmd==='move'){if(a.length!==4)throw new Error('move requires id, dx and dy');const id=a[1],dx=num(a[2],'dx'),dy=num(a[3],'dy');return edit(d=>{const s=shape(d,id);s.move(dx,dy);return `${s.type}#${id} moved by (${dx},${dy})`;});}
  if(cmd==='scale'){if(a.length!==3)throw new Error('scale requires id and factor');const id=a[1],factor=num(a[2],'factor');if(factor<=0)throw new Error('scale factor must be positive');return edit(d=>{const s=shape(d,id);s.scale(factor);return `${s.type}#${id} scaled by ${factor}`;});}
  if(cmd==='set'){const id=a[1],attr=a[2],value=a.slice(3).join(' ');if(!attr||a.length<4)throw new Error('set requires id, attribute and value');return edit(d=>{const s=shape(d,id);applyAttribute(extensions.attributeHandlers(),s,attr,value);return `${s.type}#${id} updated: ${attr}="${value}"`;});}
  if(cmd==='addto'){if(a.length!==3)throw new Error('addto requires container id and shape id');const gid=a[1],id=a[2];return edit(d=>{const target=shape(d,gid),s=shape(d,id);if(!target.isContainer())throw new Error(`not a container: ${gid}`);if(target===s||s.contains(target))throw new Error(`cannot add container into its own descendant: ${gid}`);(s.parent as GroupShape).removeChild(s);(target as GroupShape).addChild(s);return `${s.type}#${id} moved to g#${gid}`;});}
  if(cmd==='group'){const gid=a[1],ids=a.slice(2);if(!gid||!ids.length)throw new Error('group requires id and at least one shape');return edit(d=>{const ss=ids.map(id=>shape(d,id));for(const s of ss)for(const t of ss)if(s!==t&&(s===t.parent||s.contains(t)))throw new Error(`cannot group a container into its own descendant: ${s.id}`);const originalParents=ss.map(s=>s.parent as GroupShape);const sameParent=originalParents.every(p=>p===originalParents[0]);const parent=sameParent?originalParents[0]:d.root;const indexes=ss.map((s,i)=>originalParents[i].children().indexOf(s));const insertion=Math.min(...indexes.filter(i=>i>=0));const ordered=sameParent?[...ss].sort((left,right)=>originalParents[0].children().indexOf(left)-originalParents[0].children().indexOf(right)):ss;const g=new GroupShape(gid);d.add(g,parent);parent.removeChild(g);parent.addChild(g,Number.isFinite(insertion)?insertion:parent.children().length);for(const s of ordered){(s.parent as GroupShape).removeChild(s);g.addChild(s);}return `g#${gid} created with ${ss.length} children`;});}
  if(cmd==='ungroup'){const id=a[1];return edit(d=>{const g=shape(d,id);if(!g.isContainer())throw new Error(`not a container: ${id}`);if((g as GroupShape).kind!=='g')throw new Error(`cannot ungroup composite shape: ${id}`);const p=g.parent as GroupShape;if(!p||p===d.root)throw new Error(`cannot ungroup top-level container: ${id}`);const i=p.removeChild(g);const cs=g.children();cs.forEach((c,n)=>p.addChild(c,i+n));d.unregister(g);return `g#${id} ungrouped`;});}
  if(cmd==='front'||cmd==='back'){const id=a[1];return edit(d=>{const s=shape(d,id),p=s.parent as GroupShape;if(!p)throw new Error(`no such shape: ${id}`);p.removeChild(s);p.addChild(s,cmd==='front'?p.children().length:0);return `${s.type}#${id} moved to ${cmd}`;});}
  if(cmd==='tree'){const s=a[1]?shape(d,a[1]):d.root;return renderTree(s,d,extensions.treeDecorators());}
  if(cmd==='show'){const s=shape(d,a[1]);const attrs=Object.entries(s.getAttributes()).filter(([k])=>k!=='text').map(([k,v])=>`  ${k}=${v}`).join('\n');return `${s.summary()} parent=${s.parent?s.parent.type+'#'+s.parent.id:'svg'}${attrs?'\n'+attrs:''}`;}
  if(cmd==='undo'){if(ioBlocked)throw new Error('undo not allowed after io command');history.undo(d);extensions.notifyDocument({kind:'changed',document:d});return 'undone';}
  if(cmd==='redo'){if(ioBlocked)throw new Error('redo not allowed after io command');history.redo(d);extensions.notifyDocument({kind:'changed',document:d});return 'redone';}
  throw new Error(`unknown command: ${cmd}`);
}
const commandPlugin={manifest:{name:'@svgframe/builtin-commands',contributes:{commands:HELP.split('\n').map(help=>help.split(' ')[0])}},activate(registrar:ExtensionRegistrar){
  for(const help of HELP.split('\n')){const name=help.split(' ')[0];const command:Command={name,help,execute(args,context){return executeBuiltin([name,...args],context);}};registrar.registerCommand(command);}
}};
extensions.activate(commandPlugin);
function installPlugin(entry: ExtensionPlugin | PluginDefinition): void {
  if ('plugin' in entry) extensions.activate(entry.plugin,entry.manifest,entry.options,environment);
  else extensions.activate(entry,entry.manifest,undefined,environment);
}
for(const plugin of plugins)installPlugin(plugin);

function execute(line:string):string|undefined{
  const {args,quoted}=tokenize(line);if(!args.length)return;
  const command=extensions.command(args[0].toLowerCase());
  if(!command)throw new Error(`unknown command: ${args[0].toLowerCase()}`);
  return command.execute(args.slice(1), {getDocument:()=>doc,quotedArguments:quoted.slice(1)});
}
return {execute,installPlugin,contributions:()=>extensions.contributions()};
}
