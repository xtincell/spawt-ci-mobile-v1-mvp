ObjC.import('PDFKit');ObjC.import('Foundation');
function run(argv){
  const url=$.NSURL.fileURLWithPath(argv[0]);
  const doc=$.PDFDocument.alloc.initWithURL(url);
  const n=doc.pageCount; let out=[];
  for(let i=0;i<n;i++){const p=doc.pageAtIndex(i);const s=p.string;out.push("=====PAGE "+(i+1)+"=====\n"+(s?ObjC.unwrap(s):""));}
  const str=$.NSString.alloc.initWithUTF8String(out.join("\n"));
  str.writeToFileAtomicallyEncodingError(argv[1],true,$.NSUTF8StringEncoding,null);
  return "pages "+n;
}
