# Renderiza una figura guardada: luz (gris) y zonas (mapa de color). uso: pinta.py figura.blend giro salida alto muestras luzgiro
from escena import *
b,g,sal,alto,ms=sys.argv[1],float(sys.argv[2]),sys.argv[3],int(sys.argv[4]),int(sys.argv[5]); cfg=dict(a.split('=') for a in sys.argv[6:])
bpy.ops.wm.open_mainfile(filepath=b); S=bpy.context.scene
el=math.radians(float(cfg.get('el',0))); rollo=math.radians(float(cfg.get('rollo',0)))
from mathutils import Vector,Matrix
dg=bpy.context.evaluated_depsgraph_get(); pts=[]
for o in S.objects:
    if o.type=='MESH': pts+=[o.matrix_world@v.co for v in o.evaluated_get(dg).data.vertices][::3]
ce=(Vector((min(p[i] for p in pts) for i in range(3)))+Vector((max(p[i] for p in pts) for i in range(3))))/2
a=math.radians(g); d=Vector((math.sin(a)*math.cos(el),-math.cos(a)*math.cos(el),math.sin(el))) # de la figura a la camara
q=(-d).to_track_quat('-Z','Y').to_matrix().to_4x4()@Matrix.Rotation(rollo,4,'Z'); dist=float(cfg.get('dist',5.5))
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); S.collection.objects.link(cam); cam.matrix_world=Matrix.Translation(ce+d*dist)@q; S.camera=cam; cam.data.lens=60; cam.data.sensor_width=36
bpy.context.view_layer.update(); inv=cam.matrix_world.inverted(); pr=[inv@p for p in pts]; xs=[p.x/-p.z for p in pr]; ys=[p.y/-p.z for p in pr]
w,h=max(xs)-min(xs),max(ys)-min(ys); mx,my=(max(xs)+min(xs))/2,(max(ys)+min(ys))/2; mg=1.05; W=int(alto*w/h); 
S.render.resolution_x=W; S.render.resolution_y=alto; big=max(w,h)*mg; cam.data.angle=2*math.atan(big/2); cam.data.shift_x=mx/big; cam.data.shift_y=my/big
S.render.film_transparent=True; S.render.engine='CYCLES'; S.cycles.samples=ms; S.view_settings.view_transform='Standard'
# gris: textura a gris
for m in bpy.data.materials:
    if not m.node_tree: continue
    t=m.node_tree; bs=t.nodes.get('Principled BSDF')
    for l in list(t.links):
        if l.to_socket==bs.inputs['Base Color']:
            h1=t.nodes.new('ShaderNodeHueSaturation'); h1.inputs['Saturation'].default_value=0; fr=l.from_socket; k=t.nodes.new('ShaderNodeBrightContrast'); k.inputs['Bright'].default_value={'zapato':.35,'pelo':-.02}.get(m.name,0); t.links.new(fr,h1.inputs['Color']); t.links.new(h1.outputs[0],k.inputs[0]); t.links.new(k.outputs[0],bs.inputs['Base Color'])
if not S.world: S.world=bpy.data.worlds.new('w')
S.world.use_nodes=True; bg=S.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=float(cfg.get('amb',.05))
def luz(az,elv,e,tam):
    a2=math.radians(g+az); e2=math.radians(elv); dd=Vector((math.sin(a2)*math.cos(e2),-math.cos(a2)*math.cos(e2),math.sin(e2)))
    if rollo: dd=Matrix.Rotation(rollo,3,d)@dd
    L=bpy.data.lights.new('l','AREA'); L.energy=e; L.size=tam; o=bpy.data.objects.new('l',L); S.collection.objects.link(o); o.location=ce+dd*3.2; o.rotation_euler=(-dd).to_track_quat('-Z','Y').to_euler()
def zona(m,base,reglas):
    # mezcla dos materiales segun la posicion en reposo: asi las medias, la franja y los vivos salen como dibujados en la tela
    pass
lado=float(cfg.get('lado',1))
luz(-55*lado,42,62,.7); luz(140*lado,25,210,.7); luz(-150*lado,12,130,.7); luz(45*lado,-20,5,2)
S.cycles.use_denoising=True; S.render.image_settings.color_mode='RGBA'; S.render.filepath=sal+'-luz.png'; bpy.ops.render.render(write_still=True)
Z=dict(piel=(1,0,0),ojos=(1,0,0),playera=(0,1,0),short=(0,0,1),zapato=(1,0,1),pelo=(0,1,1),ceja=(0,1,1),diente=(1,0,0),detalle=(1,1,1)); MED=(1,1,0); DET=(1,1,1)
def nodo(t,k,**kw):
    n=t.nodes.new(k); [setattr(n,a,b) for a,b in kw.items()]; return n
def mate(t,op,a,b):
    n=nodo(t,'ShaderNodeMath',operation=op)
    for i,x in enumerate((a,b)):
        if x is None: continue
        if isinstance(x,(int,float)): n.inputs[i].default_value=x
        else: t.links.new(x,n.inputs[i])
    return n.outputs[0]
def dentro(t,x,a,b): return mate(t,'MULTIPLY',mate(t,'GREATER_THAN',x,a),mate(t,'LESS_THAN',x,b))
for m in bpy.data.materials:
    if m.name in Z:
        t=m.node_tree; em=nodo(t,'ShaderNodeEmission'); em.inputs[0].default_value=(*Z[m.name],1); out=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL')
        at=nodo(t,'ShaderNodeAttribute',attribute_name='reposo'); sp=nodo(t,'ShaderNodeSeparateXYZ'); t.links.new(at.outputs['Vector'],sp.inputs[0]); x,y,z=sp.outputs; ax=mate(t,'ABSOLUTE',x,None); col=None
        def capa(col,mask,c):
            n=nodo(t,'ShaderNodeMix',data_type='RGBA'); t.links.new(mask,n.inputs[0]); 
            if col is None: n.inputs[6].default_value=(*Z[m.name],1)
            else: t.links.new(col,n.inputs[6])
            n.inputs[7].default_value=(*c,1); return n.outputs[2]
        if m.name=='piel':
            pier=mate(t,'MULTIPLY',mate(t,'LESS_THAN',y,S['med']),mate(t,'LESS_THAN',ax,3.6)); col=capa(None,pier,MED); col=capa(col,mate(t,'MULTIPLY',pier,mate(t,'ADD',dentro(t,y,S['med']-.30,S['med']-.12),dentro(t,y,S['med']-.60,S['med']-.42))),DET)
        if m.name=='piel' and S.get('guante',0)>0: col=capa(col,mate(t,'GREATER_THAN',ax,S['guante']-.42),MED)
        if m.name=='zapato': col=capa(None,mate(t,'GREATER_THAN',y,S['tob']+.28),MED)
        if m.name=='playera':
            diag=mate(t,'ADD',mate(t,'MULTIPLY',x,.72),mate(t,'MULTIPLY',y,-.70)); k=-.70*(S['pecho']-.9); torso=mate(t,'LESS_THAN',ax,S['hombro']+.15)
            torso=mate(t,'MULTIPLY',torso,mate(t,'GREATER_THAN',y,S['cadera']+1.0)); col=capa(None,mate(t,'MULTIPLY',torso,dentro(t,diag,k-.62,k+.10)),DET); col=capa(col,mate(t,'MULTIPLY',torso,dentro(t,diag,k+.26,k+.48)),DET)
            # vivo de la manga: distancia a lo largo del brazo
            h,cd=S['hom'],S['codo']; L=[cd[i]-h[i] for i in range(3)]; ll=sum(v*v for v in L); lon=mate(t,'ADD',mate(t,'MULTIPLY',ax,L[0]/ll),mate(t,'ADD',mate(t,'MULTIPLY',y,L[1]/ll),-(h[0]*L[0]+h[1]*L[1])/ll)); fuera=mate(t,'MULTIPLY',mate(t,'GREATER_THAN',ax,S['hombro']+.35),mate(t,'GREATER_THAN',y,S['pecho']-2.2))
            col=capa(col,mate(t,'MULTIPLY',fuera,mate(t,'GREATER_THAN',lon,float(cfg.get('vivo',.52)))),DET)
        if m.name=='short': col=capa(None,mate(t,'LESS_THAN',y,S['corte']+.22),DET)
        if col: t.links.new(col,em.inputs[0])
        if m.name in('pelo','ceja'):
            im=next(n for n in t.nodes if n.type=='TEX_IMAGE'); tr=nodo(t,'ShaderNodeBsdfTransparent'); mx=nodo(t,'ShaderNodeMixShader'); t.links.new(im.outputs[1],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(em.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],out.inputs[0])
        else: t.links.new(em.outputs[0],out.inputs[0])
S.cycles.samples=8; S.cycles.use_denoising=False; S.render.filepath=sal+'-zonas.png'; bpy.ops.render.render(write_still=True)
