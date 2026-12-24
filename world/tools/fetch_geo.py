"""Overture Maps(공개 S3)에서 지역별 원자료를 받아 parquet으로 저장한다.
사용: python fetch_geo.py <저장 폴더> <seoul|pyeongtaek> <theme/type>"""
import sys, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, pyarrow.fs as fs, time
REL="2026-12-16.0"
BOX={"seoul":(126.86,37.470,127.26,37.615),"pyeongtaek":(127.035,36.965,127.145,37.075)}
out,reg,tt=sys.argv[1:4]
x0,y0,x1,y1=BOX[reg]; theme,typ=tt.split("/")
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=__import__("os").environ.get("HTTPS_PROXY"),tls_ca_file_path="/root/.ccr/ca-bundle.crt") if False else fs.S3FileSystem(anonymous=True,region="us-west-2")
t=time.time()
d=ds.dataset(f"overturemaps-us-west-2/release/{REL}/theme={theme}/type={typ}/",filesystem=s3,format="parquet")
b=lambda k:ds.field("bbox",k)
f=(b("xmin")<x1)&(b("xmax")>x0)&(b("ymin")<y1)&(b("ymax")>y0)
tab=d.to_table(filter=f)
pq.write_table(tab,f"{out}/{reg}-{typ}.parquet"); print(reg,typ,tab.num_rows,round(time.time()-t),"s",tab.nbytes//1000,"KB")
