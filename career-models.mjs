const looks = new Map([
  ["铁衣", { motif:"玄鐵護城", cloth:0x43545b, shade:0x242a37, accent:0xc9a872, metal:0x7b9290, cut:"armor", hair:"crest", prop:"shield" }],
  ["血河", { motif:"丹楓巡騎", cloth:0x94454c, shade:0x4a2634, accent:0xe58b68, metal:0xd5b279, cut:"armor", hair:"tail", prop:"standard" }],
  ["碎梦", { motif:"紫夜雙刃", cloth:0x554471, shade:0x292536, accent:0xbb9bdd, metal:0xc8bde2, cut:"short", hair:"tie", prop:"twins" }],
  ["素问", { motif:"春藤藥師", cloth:0xc0d9b4, shade:0x4e786b, accent:0xc3df95, metal:0xe5bd7d, cut:"long", hair:"crown", prop:"blossom" }],
  ["神相", { motif:"松間笛客", cloth:0x5482a0, shade:0x2e4b6b, accent:0x9ed1e3, metal:0xc4dbe1, cut:"long", hair:"tail", prop:"flute" }],
  ["九灵", { motif:"幽庭引燈", cloth:0x6b4687, shade:0x332b54, accent:0xe3a4eb, metal:0xc7a4c5, cut:"long", hair:"crown", prop:"lantern" }],
  ["龙吟", { motif:"青玉行俠", cloth:0x428e77, shade:0x235354, accent:0x9fe1bd, metal:0xc5e6dc, cut:"short", hair:"crest", prop:"saber" }],
  ["玄机", { motif:"星盤匠人", cloth:0x85703d, shade:0x3c453d, accent:0xe7c371, metal:0xbd8d48, cut:"armor", hair:"tie", prop:"astrolabe" }],
  ["鸿音", { motif:"赤羽鳴鈴", cloth:0xbf694a, shade:0x664250, accent:0xffbf80, metal:0xe3ba70, cut:"long", hair:"crest", prop:"bell" }],
  ["潮光", { motif:"海月引潮", cloth:0x398c9c, shade:0x294968, accent:0x92e7e9, metal:0xb9e4ef, cut:"long", hair:"crown", prop:"crescent" }],
  ["沧澜", { motif:"墨浪凌江", cloth:0x416788, shade:0x273343, accent:0xa5cce8, metal:0xaac4d9, cut:"armor", hair:"tail", prop:"wave" }],
  ["妙音", { motif:"杏雨弦師", cloth:0xb16e85, shade:0x684662, accent:0xf4b7cb, metal:0xf0d1ad, cut:"long", hair:"tie", prop:"lyre" }],
  ["惊鸿", { motif:"白鷺踏風", cloth:0xd1c5a5, shade:0x575671, accent:0xf2dec4, metal:0xc4b099, cut:"short", hair:"crown", prop:"bird" }],
  ["荒羽", { motif:"北嶺逐風", cloth:0x8b6344, shade:0x494c40, accent:0xe7ab72, metal:0xc3a277, cut:"short", hair:"crest", prop:"antlers" }],
]);

export function buildCareerModel(THREE, career) {
  const look = looks.get(career);
  if (!look) return null;

  const model = new THREE.Group();
  const materials = createMaterials(THREE, look);
  const geometry = createMeshTools(THREE, model);
  buildPedestal(geometry, materials);
  buildFigure(geometry, materials, look);
  buildProp(geometry, materials, look.prop);
  return { model, accent: look.accent, motif: look.motif };
}

function createMaterials(THREE, look) {
  const matte = (color, roughness = .68, metalness = .03) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const tint = (color, amount) => new THREE.Color(color).multiplyScalar(amount);
  return {
    cloth:matte(look.cloth), fold:matte(tint(look.cloth,.77)),
    shade:matte(look.shade), accent:matte(look.accent,.43,.16),
    metal:matte(look.metal,.33,.48), bright:matte(0xf1d9a6,.35,.32),
    hair:matte(tint(look.shade,.43),.49), skin:matte(0xe6b597,.72),
    eye:matte(0x252024,.48), base:matte(0x222b30,.62,.25),
    light:new THREE.MeshStandardMaterial({
      color:look.accent, emissive:look.accent, emissiveIntensity:.46, roughness:.42,
    }),
  };
}

function createMeshTools(THREE, model) {
  const up = new THREE.Vector3(0,1,0);

  function mesh(geometry, material, x, y, z) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x,y,z);
    model.add(part);
    return part;
  }

  function oval(material, x,y,z, width,height,depth) {
    const part = mesh(new THREE.SphereGeometry(1,12,8),material,x,y,z);
    part.scale.set(width,height,depth);
    return part;
  }

  function cylinder(material,x,y,z, top,bottom,height, sides = 20) {
    return mesh(new THREE.CylinderGeometry(top,bottom,height,sides),material,x,y,z);
  }

  function rod(material, a,b, from,to = from, sides = 8) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const mid = start.clone().lerp(end,.5);
    const part = cylinder(material,mid.x,mid.y,mid.z,to,from,start.distanceTo(end),sides);
    part.quaternion.setFromUnitVectors(up,end.sub(start).normalize());
    return part;
  }

  function ring(material,x,y,z, radius, thickness, arc = Math.PI * 2) {
    return mesh(new THREE.TorusGeometry(radius,thickness,8,24,arc),material,x,y,z);
  }

  function shape(material,x,y,z, points, depth = .035, bevel = .012) {
    const face = new THREE.Shape();
    face.moveTo(...points[0]);
    for (const point of points.slice(1)) face.lineTo(...point);
    face.closePath();
    return mesh(new THREE.ExtrudeGeometry(face,{
      depth, bevelEnabled:bevel > 0, bevelSize:bevel, bevelThickness:bevel, bevelSegments:1, steps:1,
    }),material,x,y,z);
  }

  // Alternating radial folds give the mantle or skirt depth on each side of the turntable.
  function garment(material,x,y,z, levels, folds = 0) {
    const segments = 24;
    const vertices = [], triangles = [];
    for (const [height, width, depth] of levels) {
      for (let i=0; i<segments; i++) {
        const a = i * 2 * Math.PI / segments;
        const r = 1 + folds * Math.cos(a * 6);
        vertices.push(Math.cos(a) * width * r,height,Math.sin(a) * depth * r);
      }
    }
    for (let row=0; row<levels.length-1; row++) {
      for (let i=0; i<segments; i++) {
        const a=row*segments+i, b=row*segments+(i+1)%segments;
        const c=a+segments, d=b+segments;
        triangles.push(a,c,b,b,c,d);
      }
    }
    const bottom = vertices.length / 3;
    vertices.push(0,levels[0][0],0,0,levels.at(-1)[0],0);
    const top = bottom+1;
    for (let i=0; i<segments; i++) {
      const next=(i+1)%segments, edge=(levels.length-1)*segments;
      triangles.push(bottom,i,next,top,edge+next,edge+i);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    return mesh(geometry,material,x,y,z);
  }

  return { mesh, oval, cylinder, rod, ring, shape, garment };
}

function buildPedestal(g, m) {
  g.cylinder(m.base,0,.05,0,.58,.63,.10,48);
  g.cylinder(m.shade,0,.112,0,.55,.57,.035,48);
  g.cylinder(m.base,0,.138,0,.53,.55,.023,48);
  g.ring(m.metal,0,.103,0,.576,.009).rotation.x = Math.PI/2;
  g.ring(m.accent,0,.153,0,.478,.008).rotation.x = Math.PI/2;
  for (let i=0; i<8; i++) {
    const a = i * Math.PI / 4;
    g.oval(m.metal,.513*Math.sin(a),.151,.513*Math.cos(a),.017,.006,.017);
  }
}

function buildFigure(g, m, look) {
  const armored = look.cut === "armor", long = look.cut === "long";
  const shoulders = armored ? .27 : .22;
  const hem = long ? .32 : armored ? .48 : .64;

  for (const side of [-1,1]) {
    const ankle = [side*.166,.245,side*.025];
    const knee = [side*.15,.56,-.013];
    const hip = [side*.12,.99,-.02];
    g.oval(m.hair,ankle[0],.23,.072+ankle[2],.096,.079,.155);
    g.rod(m.shade,ankle,knee,.081,.097);
    g.rod(m.metal,[ankle[0],.34,ankle[2]],[ankle[0],.365,ankle[2]],.090);
    g.rod(m.fold,knee,hip,.106,.137);
  }

  g.garment(m.shade,0,0,-.025,[[hem-.025,.29,.245],[hem+.13,.27,.215],[1.005,.18,.144]],.075);
  g.garment(m.cloth,0,0,-.025,[[hem,.283,.235],[hem+.13,.266,.211],[1.055,.172,.142]],.07);
  g.garment(m.cloth,0,0,0,[[.97,.17,.135],[1.12,.173,.143],[1.40,shoulders,.157],[1.52,.16,.135]],.035);
  g.garment(m.shade,0,0,0,[[.965,.185,.15],[1.027,.181,.151]],.025);
  g.garment(m.accent,0,0,0,[[.973,.188,.153],[.99,.188,.154]],.025);
  g.shape(m.metal,0,.994,.157,[[-.063,0],[0,-.034],[.063,0],[0,.036]],.023);
  g.oval(m.light,0,.996,.193,.029,.022,.012);

  for (const side of [-1,1]) {
    const shoulder = [side*shoulders,1.414,0];
    const elbow = [side*.315,1.20,.012];
    const wrist = [side*(side>0 ? .49 : .37),side>0 ? 1.22 : 1.02,.095];
    g.oval(m.cloth,...shoulder,.108,.13,.125);
    g.rod(m.cloth,shoulder,elbow,.104,.098);
    g.rod(m.fold,elbow,wrist,.102,long ? .114 : .062);
    g.rod(m.metal,wrist,[wrist[0]*.965,wrist[1]+.019,wrist[2]-.011],long ? .116 : .065);
    g.oval(m.skin,wrist[0]+side*.014,wrist[1]-.017,wrist[2]+.035,.054,.065,.047);
    g.rod(m.accent,[side*.118,1.497,.119],[0,1.304,.163],.015);
    g.rod(m.metal,[side*.119,1.497,.113],[0,1.304,.156],.022);
  }

  if (armored) {
    for (const side of [-1,1]) {
      g.shape(m.metal,side*.236,1.447,.058,[
        [-.105,-.006],[-.065,.09],[.067,.075],[.11,.008],[.069,-.061],[-.074,-.06],
      ],.041).rotation.z = -side*.28;
      for (let i=0; i<3; i++) {
        g.shape(m.shade,side*.093,1.345-i*.071,.149,[[-.087,-.033],[.082,-.04],[.096,.02],[-.09,.038]],.02);
        g.rod(m.metal,[side*.093-.055,1.345-i*.071,.187],[side*.093+.057,1.345-i*.071,.187],.008);
      }
    }
  } else {
    g.shape(m.fold,0,1.01,.119,[[0,0],[.068,-.08],[.121,hem-1.06],[-.061,hem-.99],[-.043,-.088]],.017).rotation.x = -.12;
    g.rod(m.accent,[.05,.975,.164],[.13,hem+.025,.203],.011);
    g.oval(m.metal,.066,.82,.214,.019,.040,.015);
  }

  g.cylinder(m.skin,0,1.557,0,.072,.076,.176,16);
  buildHead(g,m,look.hair);
}

function buildHead(g,m,style) {
  g.oval(m.skin,0,1.756,.018,.151,.192,.137);
  g.oval(m.skin,0,1.674,.033,.128,.10,.111);
  g.oval(m.hair,0,1.821,-.031,.162,.149,.128);
  g.oval(m.hair,.048,1.844,.065,.115,.091,.085).rotation.z=-.35;
  g.oval(m.hair,-.107,1.780,.067,.042,.111,.069).rotation.z=-.19;

  for (const side of [-1,1]) {
    g.oval(m.skin,side*.148,1.748,.027,.027,.045,.025);
    g.oval(m.eye,side*.058,1.752,.144,.018,.009,.005);
    g.oval(m.hair,side*.060,1.776,.145,.025,.006,.005).rotation.z = side*.13;
  }
  g.oval(m.skin,0,1.731,.15,.021,.029,.024);
  g.oval(m.fold,0,1.695,.14,.024,.004,.007);

  if (style === "tail") {
    g.oval(m.hair,0,1.862,-.127,.083,.08,.083);
    g.rod(m.metal,[0,1.861,-.144],[0,1.819,-.192],.053);
    g.oval(m.hair,.051,1.622,-.173,.065,.235,.052).rotation.z=.23;
  } else if (style === "crown") {
    g.oval(m.hair,0,1.930,-.026,.096,.09,.084);
    g.rod(m.accent,[-.104,1.901,-.024],[.119,1.941,-.024],.013);
    g.oval(m.light,.119,1.941,-.024,.028,.029,.029);
    g.rod(m.metal,[.146,1.747,.045],[.146,1.681,.047],.008);
    g.oval(m.accent,.146,1.678,.05,.016,.025,.013);
  } else if (style === "crest") {
    g.oval(m.hair,0,1.935,-.029,.073,.087,.074);
    g.shape(m.metal,0,1.922,.028,[[-.071,-.052],[-.04,.04],[0,.068],[.04,.028],[.07,-.05]],.018);
    g.oval(m.light,0,1.955,.061,.022,.036,.014);
  } else {
    g.oval(m.hair,0,1.914,-.048,.081,.061,.076);
    g.rod(m.accent,[-.149,1.817,.112],[.155,1.818,.099],.011);
    g.oval(m.accent,-.158,1.826,.063,.03,.025,.03);
  }
}

function blade(g,m,x,y,z,rotation,scale=1) {
  const profile = [[-.055,-.145],[-.066,.02],[-.025,.36],[.048,.57],[.102,.77],[.145,.86],[.141,.57],[.096,.19],[.064,.02],[.043,-.145]];
  g.shape(m.metal,x,y,z,profile.map(([a,b])=>[a*scale,b*scale]),.032).rotation.z = rotation;
  const tip = [x-.18*scale*Math.sin(rotation),y-.18*scale*Math.cos(rotation),z+.023];
  g.rod(m.shade,[x,y,z+.022],tip,.026,.029);
  g.rod(m.bright,[x-.087*Math.cos(rotation),y+.087*Math.sin(rotation),z+.023],
    [x+.091*Math.cos(rotation),y-.091*Math.sin(rotation),z+.023],.017);
  g.oval(m.light,...tip,.027,.026,.022);
}

function staff(g,m,x=.5,z=.136,top=2.32) {
  g.rod(m.shade,[x,.159,z],[x,top,z],.025);
  for (const y of [.21,1.115,1.28,top-.09]) g.cylinder(m.metal,x,y,z,.036,.036,.035,12);
}

function buildProp(g,m,prop) {
  const x=.51, z=.155;
  switch (prop) {
    case "shield": {
      const plate = [[-.32,-.17],[-.28,.25],[0,.36],[.23,.24],[.27,-.17],[.12,-.43],[-.05,-.49]];
      const shield = g.shape(m.metal,-.43,1.195,.178,plate,.069);
      shield.rotation.y=-.24;
      g.shape(m.shade,-.42,1.198,.247,plate.map(([x,y])=>[x*.81,y*.82]),.029).rotation.y=-.24;
      g.shape(m.accent,-.42,1.18,.299,[[0,.196],[.105,.013],[0,-.196],[-.111,.013]],.015);
      g.oval(m.bright,-.42,1.199,.335,.048,.07,.032);
      blade(g,m,.53,1.247,.125,2.38,.73);
      break;
    }
    case "standard": {
      staff(g,m,x,z,2.11);
      g.shape(m.metal,x,2.11,z,[[-.07,0],[-.04,.15],[.018,.415],[.098,.14],[.07,.015]],.037);
      g.shape(m.cloth,x,2.048,z+.015,[[0,0],[.30,-.054],[.357,-.226],[.21,-.18],[.067,-.23],[0,-.19]],.018);
      g.rod(m.accent,[x+.05,1.997,z+.05],[x+.25,1.946,z+.05],.009);
      break;
    }
    case "twins":
      blade(g,m,.48,1.14,.155,-.93,.87);
      blade(g,m,-.393,1.01,.15,.94,.73);
      break;
    case "blossom": {
      staff(g,m,x,z,2.08);
      for (let i=0;i<5;i++) {
        const a=i*Math.PI*2/5;
        g.oval(m.accent,x+.133*Math.cos(a),2.19+.133*Math.sin(a),z,.083,.123,.046).rotation.z=a+Math.PI/2;
      }
      g.oval(m.light,x,2.19,z+.061,.066,.066,.045);
      g.oval(m.metal,x-.082,2.078,z,.028,.079,.02).rotation.z = -.75;
      break;
    }
    case "flute": {
      g.rod(m.accent,[.283,1.11,.225],[.802,1.53,.255],.032,.027,12);
      for (let i=0;i<5;i++) {
        g.oval(m.shade,.402+i*.075,1.205+i*.061,.266+i*.004,.013,.014,.008);
      }
      g.rod(m.metal,[.763,1.493,.252],[.786,1.512,.253],.036);
      g.rod(m.bright,[.759,1.515,.26],[.736,1.342,.247],.008);
      g.oval(m.metal,.736,1.319,.247,.027,.057,.02);
      break;
    }
    case "lantern": {
      staff(g,m,x,z,1.79);
      g.ring(m.metal,x+.135,1.786,z,.135,.019,Math.PI);
      g.rod(m.metal,[x+.27,1.79,z],[x+.27,1.647,z],.014);
      g.oval(m.light,x+.27,1.485,z,.097,.138,.091);
      for (let i=0;i<4;i++) {
        const hoop=g.ring(m.metal,x+.27,1.483,z,.121,.009);
        hoop.rotation.y = i*Math.PI/4;
        hoop.scale.y = 1.26;
      }
      g.cylinder(m.metal,x+.27,1.633,z,.043,.07,.055,10);
      g.cylinder(m.metal,x+.27,1.335,z,.068,.035,.037,10);
      break;
    }
    case "saber":
      blade(g,m,.49,1.20,.139,-.59,1.06);
      g.oval(m.light,.49,1.20,.198,.045,.047,.028);
      break;
    case "astrolabe": {
      staff(g,m,x,z,1.66);
      for (let i=0;i<3;i++) {
        const hoop=g.ring(i===1?m.accent:m.metal,x,1.943,z,.285-i*.03,.016);
        hoop.rotation.y=i*.69-.43;
        hoop.rotation.x=.15*i;
      }
      g.oval(m.light,x,1.944,z,.086,.086,.086);
      for (let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        g.oval(m.bright,x+.286*Math.cos(a),1.94+.286*Math.sin(a),z,.027,.027,.027);
      }
      break;
    }
    case "bell": {
      staff(g,m,x,z,1.86);
      g.ring(m.metal,x+.16,1.858,z,.16,.02,Math.PI);
      g.rod(m.metal,[x+.319,1.858,z],[x+.319,1.716,z],.012);
      g.garment(m.metal,x+.317,1.49,z,[[0,.155,.155],[.04,.16,.16],[.105,.09,.092],[.201,.068,.07],[.227,.003,.003]]);
      g.ring(m.accent,x+.317,1.512,z,.154,.013).rotation.x=Math.PI/2;
      g.oval(m.light,x+.317,1.467,z,.034,.043,.034);
      break;
    }
    case "crescent": {
      staff(g,m,x,z,1.86);
      const profile = [[.08,-.29],[-.15,-.25],[-.25,-.06],[-.24,.13],[-.1,.292],[.116,.335],
        [-.005,.194],[-.063,.047],[-.026,-.094],[.064,-.185],[.168,-.213]];
      g.shape(m.metal,x,2.016,z,profile,.049);
      g.shape(m.accent,x,2.016,z+.052,profile.map(([x,y])=>[x*.84-.018,y*.86]),.009);
      g.oval(m.light,x+.095,2.038,z+.048,.072,.072,.047);
      break;
    }
    case "wave": {
      g.rod(m.shade,[.385,.971,z],[.771,1.522,z],.035);
      const sail = [[-.15,-.03],[.031,-.039],[.15,.047],[.24,.194],[.23,.319],[.133,.237],[.041,.202],[-.05,.224],[-.123,.156]];
      g.shape(m.metal,.698,1.451,z,sail,.049).rotation.z=.21;
      g.ring(m.light,.714,1.555,z+.071,.1,.011,Math.PI*.95).rotation.z=-.44;
      break;
    }
    case "lyre": {
      const curve = g.ring(m.metal,x+.09,1.294,z+.043,.24,.026,Math.PI*1.46);
      curve.rotation.z=2.4;
      curve.scale.set(1,1.43,1);
      g.rod(m.accent,[.371,1.508,z+.046],[.8,1.498,z+.046],.031);
      for(let i=0;i<5;i++) {
        const x=.48+.055*i;
        g.rod(m.bright,[x,1.5,z+.053],[x,1.063-.012*i,z+.053],.0055);
      }
      break;
    }
    case "bird": {
      g.rod(m.metal,[.49,1.19,z],[.62,1.577,z],.016);
      const wings=[[-.018,0],[-.36,.195],[-.266,-.009],[-.15,-.101],[0,-.048],[.138,-.086],[.352,.181],[.075,.067]];
      g.shape(m.accent,.623,1.639,z,wings,.028);
      g.oval(m.light,.62,1.65,z+.045,.043,.068,.03).rotation.z=.36;
      g.rod(m.bright,[.614,1.61,z+.032],[.56,1.442,z+.032],.009);
      g.rod(m.bright,[.632,1.62,z+.032],[.679,1.443,z+.035],.009);
      break;
    }
    case "antlers": {
      staff(g,m,x,z,1.908);
      for(const side of [-1,1]) {
        g.rod(m.metal,[x,1.88,z],[x+side*.151,2.083,z],.052,.033);
        g.rod(m.metal,[x+side*.151,2.083,z],[x+side*.228,2.34,z],.033,.006);
        g.rod(m.metal,[x+side*.145,2.056,z],[x+side*.057,2.284,z-.031],.028,.005);
      }
      g.oval(m.light,x,1.99,z+.047,.083,.095,.055);
      break;
    }
  }
}
