# Un trofeo propio (perfil torneado y asas), en gris y zonas como las figuras.
from escena import *
from math import *
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def torno(n,perf,m,seg=96,ondas=0,amp=0):
    vs=[];fs=[]; k=len(perf)
    for i in range(seg):
        a=2*pi*i/seg
        for j,(r,z,*o) in enumerate(perf):
            q=r*(1+(amp*(o[0] if o else 0))*(cos(a*ondas) if ondas else 0)); vs.append((q*cos(a),q*sin(a),z))
    for i in range(seg):
        for j in range(k-1): fs.append((i*k+j,((i+1)%seg)*k+j,((i+1)%seg)*k+j+1,i*k+j+1))
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs); o=bpy.data.objects.new(n,me); S.collection.objects.link(o); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.materials.append(m); s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2; return o
oro=mat('playera',(.85,.85,.85),.22); base=mat('short',(.25,.25,.25),.35); det=mat('detalle',(.95,.95,.95),.2)
for m in (oro,det): m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.55
torno('base',[(0,0),(.34,0),(.345,.02),(.34,.16),(.30,.19),(.28,.20)],base); torno('aro',[(.28,.20),(.285,.21),(.28,.25),(.20,.28)],det)
torno('pie',[(.20,.28),(.12,.34),(.075,.44),(.065,.56),(.09,.62),(.12,.645),(.09,.67),(.075,.70)],oro)
torno('copa',[(.075,.70),(.16,.74,.6),(.27,.84,1),(.34,.98,1),(.375,1.16,.8),(.385,1.34,.3),(.41,1.44,0),(.42,1.47,0),(.41,1.485,0),(.385,1.46,0),(.36,1.36,0),(.33,1.10,0),(.2,.9,0),(0,.85,0)],oro,120,18,.028)
torno('banda',[(.392,1.27),(.402,1.275),(.402,1.35),(.395,1.355)],det)
for s in (1,-1):
    cu=bpy.data.curves.new('asa','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.028; cu.bevel_resolution=6; sp=cu.splines.new('NURBS'); P=[(.37,1.36),(.50,1.44),(.64,1.34),(.62,1.12),(.48,.94),(.30,.88)]; sp.points.add(len(P)-1)
    for p,(x,z) in zip(sp.points,P): p.co=(s*x,0,z,1)
    sp.use_endpoint_u=True; sp.order_u=4; o=bpy.data.objects.new('asa',cu); S.collection.objects.link(o); cu.materials.append(oro); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); q=bpy.data.objects.new('asa',me); S.collection.objects.link(q); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
for o in S.objects:
    a=o.data.attributes.new('reposo','FLOAT_VECTOR','POINT')
for k in ('med','tob','pecho','cadera','corte','hombro','cuello'): S[k]=-99.
S['hombro']=99.; S['hom']=[0.,0.,0.]; S['codo']=[1.,0.,0.]; S['cadera']=99.
bpy.ops.wm.save_as_mainfile(filepath='out/trofeo.blend')
