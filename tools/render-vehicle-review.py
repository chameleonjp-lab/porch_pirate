import bpy,json,sys,math
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]
geo=json.load(open(a[0])); out=a[1]
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=36;scene.cycles.use_denoising=False
scene.render.resolution_x=520;scene.render.resolution_y=320;scene.render.resolution_percentage=100
scene.world.color=(.33,.33,.33);scene.view_settings.view_transform='AgX'
def material(c, rough, metal=0):
 m=bpy.data.materials.new('Surface');m.diffuse_color=(*c,1);m.use_nodes=True
 d=m.node_tree.nodes.get('Principled BSDF');d.inputs['Base Color'].default_value=(*c,1);d.inputs['Metallic'].default_value=metal;d.inputs['Roughness'].default_value=rough
 return m
def aim(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=200);bpy.context.object.data.materials.append(material((.18,.22,.19),.79))
bpy.ops.object.camera_add(location=(6.4,4.9,3.1));c=bpy.context.object;c.data.type='ORTHO';c.data.ortho_scale=6.4;aim(c,(0,0,.66));scene.camera=c
for pos,energy,size in [((1.6,1.4,5),840,4.8),((-2,-3,4),480,3.3)]:
 bpy.ops.object.light_add(type='AREA',location=pos);l=bpy.context.object;l.data.energy=energy;l.data.shape='DISK';l.data.size=size;aim(l,(0,0,.5))
for phase,items in geo.items():
 parts=[]
 for d in items:
  v=[(d['p'][i],-d['p'][i+2],d['p'][i+1]) for i in range(0,len(d['p']),3)]
  faces=[(i,i+1,i+2) for i in range(0,len(v),3)]
  mesh=bpy.data.meshes.new('QA');mesh.from_pydata(v,[],faces);mesh.update();o=bpy.data.objects.new('QA',mesh);scene.collection.objects.link(o);parts.append(o);o.data.materials.append(material(d['color'],d['rough'],d['metal']))
 scene.render.filepath=out+'/'+phase+'.png';bpy.ops.render.render(write_still=True)
 for o in parts:bpy.data.objects.remove(o,do_unlink=True)
