import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { brandTokens as t } from '../brand/tokens';
import { ammoniaDemo, ammoniaDemoRange, demoDefaults, type DemoInput } from './ammoniaDemo';

function Choices<T extends string | number>({ label, choices, value, onChange }: { label: string; choices: readonly {value:T;label:string}[]; value:T; onChange:(value:T)=>void }) {
  return <View style={styles.group}><Text style={styles.label}>{label}</Text><View style={styles.row}>{choices.map(item=>
    <Pressable key={String(item.value)} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:value===item.value}} onPress={()=>onChange(item.value)} style={[styles.choice,value===item.value&&styles.selected]}>
      <Text style={[styles.choiceText,value===item.value&&styles.selectedText]}>{item.label}</Text>
    </Pressable>)}</View></View>;
}
const numbers=(values:readonly number[],suffix:string,prefix='')=>values.map(value=>({value,label:prefix+String(value)+suffix}));
const explanation = {
  missing_or_invalid_input:'The synthetic input cannot be interpreted.',
  unsupported_water_context:'Freshwater context is required.',
  unsupported_unit_or_convention:'The reporting convention is not established. No concentration can be calculated.',
  unconfirmed_or_low_quality:'A required measurement is unavailable or unconfirmed.',
  sample_mismatch:'The observations do not belong to the same tank sample context.',
  outside_reference_domain:'The scenario is outside the reference model domain.',
  invalid_time:'The observation timestamp is unusable.',
  stale_evidence:'A synthetic observation is too old for this demonstration protocol.',
  misaligned_evidence:'The synthetic measurements are too far apart in time for this demonstration protocol.',
  invalid_policy:'The experimental alignment policy is invalid.'
};
export function AmmoniaIntelligencePreview(){
  const [open,setOpen]=useState(false);
  const [input,setInput]=useState<DemoInput>({...demoDefaults});
  const change=<K extends keyof DemoInput,>(key:K,value:DemoInput[K])=>setInput(previous=>({...previous,[key]:value}));
  const result=ammoniaDemo(input);
  const [profile,setProfile]=useState<'none'|'narrow'|'wide'>('none');
  const sensitivity=profile==='none'?null:ammoniaDemoRange(input,profile);
  return <View style={styles.shell}>
    <Text style={styles.kicker}>SCIENTIFIC INTELLIGENCE · SYNTHETIC ONLY</Text>
    <Text accessibilityRole="header" style={styles.title}>Ammonia intelligence</Text>
    <Text style={styles.body}>Explore how pH and temperature change the equilibrium fraction of un-ionised ammonia at a fixed total concentration. This is a fictional freshwater experiment, not an assessment of your aquarium.</Text>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={styles.choice} onPress={()=>setOpen(v=>!v)}><Text style={styles.choiceText}>{open?'Close ammonia experiment':'Explore ammonia experiment'}</Text></Pressable>
    {open&&<View style={styles.group}>
      <Choices label="Illustrative pH" choices={numbers([6,7,8,9,10],'','pH ')} value={input.ph} onChange={v=>change('ph',v)}/>
      <Choices label="Illustrative temperature" choices={numbers([20,24,26,30],' °C')} value={input.temperature} onChange={v=>change('temperature',v)}/>
      <Choices label="Total ammonia (synthetic concentration)" choices={numbers([0,0.25,1,2],' mg/L')} value={input.total} onChange={v=>change('total',v)}/>
      <Choices<DemoInput['convention']> label="Explicit mass reporting convention" choices={[{value:'mg/L as N (total ammonia)',label:'Total ammonia as nitrogen'},{value:'mg/L as NH3 (total ammonia equivalent)',label:'Total ammonia as NH₃ equivalent'}]} value={input.convention} onChange={v=>change('convention',v)}/>
      <Choices<DemoInput['evidence']> label="Synthetic evidence availability" choices={[{value:'aligned',label:'Aligned measurements'},{value:'unavailable',label:'Temperature unavailable'},{value:'misaligned',label:'Measurements misaligned'},{value:'unknown_convention',label:'Reporting convention unknown'}]} value={input.evidence} onChange={v=>change('evidence',v)}/>
      <Choices<'none'|'narrow'|'wide'> label="Illustrative measurement deviations" choices={[{value:'none',label:'Nominal only'},{value:'narrow',label:'Narrow example bounds'},{value:'wide',label:'Wide example bounds'}]} value={profile} onChange={setProfile}/>
      <View accessibilityLiveRegion="polite" style={styles.result}>
        {result.kind==='estimate'?<>
          <Text style={styles.label}>Estimated un-ionised NH₃ fraction</Text><Text style={styles.value}>{(result.fraction*100).toFixed(2)}%</Text>
          <View style={styles.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><View style={[styles.fill,{width:`${result.fraction*100}%`}]}/></View>
          <Text style={styles.body}>Estimated NH₃-N: {result.unIonizedMgNPerL.toFixed(4)} mg N/L</Text>
          <Text style={styles.body}>Estimated molecular NH₃: {result.unIonizedMgNH3PerL.toFixed(4)} mg NH₃/L</Text>
          <Text style={styles.body}>Remaining fraction is NH₄⁺. All values are estimates from fictional inputs.</Text>
          {sensitivity?.kind==='range'&&<View style={styles.group}>
            <Text style={styles.label}>Conditional sensitivity range</Text>
            <Text style={styles.body}>Assumed deviations: {profile==='narrow'?'±0.1 mg/L, ±0.1 pH, ±1 °C':'±0.25 mg/L, ±0.2 pH, ±2 °C'}. Total ammonia cannot be negative; lower endpoint limited to zero.</Text>
            <Text style={styles.body}>NH₃ fraction range: {(sensitivity.fraction.lower*100).toPrecision(3)}–{(sensitivity.fraction.upper*100).toPrecision(3)}%</Text>
            <Text style={styles.body}>Molecular NH₃ range: {sensitivity.unIonizedMgNH3PerL.lower.toPrecision(3)}–{sensitivity.unIonizedMgNH3PerL.upper.toPrecision(3)} mg NH₃/L</Text>
            <Text style={styles.small}>Illustrative assumptions, not instrument accuracy or a statistical confidence interval. Unmodelled error is not covered.</Text>
          </View>}
          {sensitivity?.kind==='unavailable'&&<Text style={styles.body}>Sensitivity range unavailable: assumed bounds are not usable.</Text>}
        </>:<><Text accessibilityRole="header" style={styles.title}>Estimate unavailable</Text><Text style={styles.body}>{explanation[result.reason]}</Text></>}
        <Text style={styles.small}>Model: {result.revision}. No validated uncertainty interval, toxicity classification, safety threshold or treatment recommendation.</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={()=>{setInput({...demoDefaults});setProfile('none');}} style={styles.choice}><Text style={styles.choiceText}>Reset ammonia experiment</Text></Pressable>
    </View>}
    <Text style={styles.small}>This experiment never saves records, reads your aquarium data or changes Aqua Now. The displayed choices are illustrative values, not recommended conditions.</Text>
  </View>;
}
const styles=StyleSheet.create({
 shell:{backgroundColor:t.deep,borderColor:t.lineDark,borderWidth:1,borderRadius:20,padding:20,marginVertical:12,gap:12},
 kicker:{color:t.cyanGlow,fontSize:13,fontWeight:'800',letterSpacing:1.2},
 title:{color:t.foam,fontSize:23,fontWeight:'800'},body:{color:t.inkDark,fontSize:15,lineHeight:22},
 small:{color:t.cyanSoft,fontSize:13,lineHeight:19},label:{color:t.foam,fontSize:14,fontWeight:'700'},
 group:{gap:8},row:{flexDirection:'row',flexWrap:'wrap',gap:8},
 choice:{minHeight:44,justifyContent:'center',backgroundColor:t.midnight,borderWidth:1,borderColor:'#456575',borderRadius:10,paddingHorizontal:12,paddingVertical:10,maxWidth:'100%'},
 selected:{backgroundColor:t.cyanGlow,borderColor:t.cyanGlow},choiceText:{color:t.foam,fontSize:14,fontWeight:'700'},selectedText:{color:t.abyss},
 result:{backgroundColor:t.abyss,borderWidth:1,borderColor:t.lineDark,borderRadius:14,padding:16,gap:10},
 value:{fontSize:34,fontWeight:'900',color:t.cyanGlow},
 track:{height:12,backgroundColor:'#456575',borderRadius:6,overflow:'hidden'},fill:{height:12,backgroundColor:t.cyanGlow}
});
