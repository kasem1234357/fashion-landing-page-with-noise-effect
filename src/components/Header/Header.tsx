
import { useEffect, useRef, useState } from "react";
import ImgContainer from "./ImgContainer"
import { ArrowLeft, ArrowRight, Star } from "lucide-react"

type Props = {}

function Header({}: Props) {
  const headerRef = useRef(null);
  const [movementPositions, setMovementPositions] = useState<{x:number,y:number}>({x:0,y:0})
  useEffect(()=>{
      const element = headerRef.current;
      if(!element) return
      const movementAction = (e:any) => {
        //@ts-ignore
          const rect = element.getBoundingClientRect();
          setMovementPositions({
              x: ((e.clientX - rect.x)/rect.width)*2 -1,
              y: ((e.clientY - rect.y)/rect.height)*2 -1
          })
      }
      
      
      //@ts-ignore
      element.addEventListener('mousemove', movementAction)
      return ()=>{
        //@ts-ignore
          element.removeEventListener('mousemove', movementAction)
      }
  }, [])
  return (
    <div className="grid grid-cols-2 min-h-[90dvh] lg:w-[94%] mx-auto" ref={headerRef} >
      <div className="header-text flex flex-col justify-between items-start  max-h-[90dvh]">
        <div className="content max-w-[520px] p-5 grid gap-7 ">
           <span className="text-highlight-text flex items-center gap-2"> <i className="w-6 h-0.5 bg-highlight block"></i> new session/editional essentials</span>
        <h2 className="text-main-text text-7xl font-semibold">Refined <br />mens wear for <br />everday <br /> confidence </h2>
        <p className="text-content-text">Lorem, ipsum dolor sit amet consectetur adipisicing elit. Nam iusto ratione ab nobis nostrum. Fuga, sequi! Ut asperiores esse magnam repudiandae,</p>
        <div className="buttons flex gap-7 pt-5">
          <button className="flex  gap-1 px-5 py-3 bg-highlight text-[#E3E5E2] font-light rounded-4xl text-xs items-center cursor-pointer">shop new Arrivals <ArrowRight size={15}/></button>
          <button className="flex  gap-1 px-5 py-3 font-semibold text-content-text  text-xs items-center border border-highlight-text rounded-4xl cursor-pointer">Explore collections <ArrowRight size={15}/></button>
        </div>
        </div>
         <div className="info h-full  max-w-200 w-full flex items-center justify-start">
          <div className="border-t border-highlight-text/30 flex justify-between items-center gap-6 pt-7">
            <div>
              <span className="text-2xl font-semibold pb-4 text-main-text">120+</span>
              <p className="text-xs text-content-text"> Ipsa ducimus dolores.</p>
            </div>
              <div>
              <span className="text-2xl font-semibold pb-4 text-main-text">24h</span>
              <p className="text-xs text-content-text">labore explicabo hic molestias maiores!.</p>
            </div>
             <div>
              <span className="text-2xl font-semibold pb-4 text-main-text">5.7</span>
              <p className="text-xs text-content-text"> amet consectetur adipisicing elit. </p>
            </div>
          </div>
         </div>
      </div>
      <div className="header-image w-full h-full  flex-1 px-10 py-6  max-h-[90dvh] aspect-3/1">
        <div className="relative bg-cyan-200  w-full h-[90%] my-[5%] rounded-t-[400px] rounded-b-[100px] max-w-[30vw] mx-auto  ">
          <ImgContainer headerRef={headerRef} />
          <div className="box2 movement bg-white w-55 h-36 absolute bottom-[3%] -right-8 rounded-md shadow-lg  uppercase text-highlight-text p-4 flex flex-col items-start justify-center text-sm font-semibold z-10 py-6 gap-3" style={{
             transform:`translate(${movementPositions.x * 50 * 0.4}px, ${movementPositions.y * 50 * 0.4}px)`
          }}>
            <h4 className="gap-2 flex items-center text-highlight"><Star /> Victor RECK</h4>
            <p className="text-xs">Lorem ipsum dolor sit, amet consectetur adipisicing elit. Quisquam, voluptate itaque.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Header