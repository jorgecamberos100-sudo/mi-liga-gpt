# Utiles de Blender: mallas, materiales, luz y camara para las figuras.
import bpy,sys,numpy as np,math; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import mh
E=.1 # decimetros a metros
def P3(v): return np.stack([v[:,0]*E,-v[:,2]*E,v[:,1]*E],1)
def mat(n,col,rug=.7,img=None,alpha=False,normal=None,gris=False):
    mt=bpy.data.materials.new(n); mt.use_nodes=True; t=mt.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rug
    if img:
        i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(mh.A+'textures/'+img,check_existing=True); t.links.new(i.outputs[0],b.inputs[0])
        if alpha: t.links.new(i.outputs[1],b.inputs['Alpha'])
    return mt
def malla(n,v,fs,m,uv=None,fu=None):
    me=bpy.data.meshes.new(n); me.from_pydata(P3(v).tolist(),[],fs); o=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(o)
    if uv is not None: l=me.uv_layers.new(); l.data.foreach_set('uv',np.asarray(uv)[np.concatenate(fu)].ravel())
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.materials.append(m); return o
def caras(r):
    o=np.concatenate([[0],np.cumsum(r['fs'])]); return [r['fv'][o[i]:o[i+1]].tolist() for i in range(len(r['fs']))],[r['fu'][o[i]:o[i+1]].tolist() for i in range(len(r['fs']))]
