import { Search, ShoppingBag, User } from "lucide-react"


type Props = {}

function Navbar({}: Props) {
  return (
    <div className='flex items-center justify-between w-full gap-4 h-[10dvh] p-5 '>
        <div className=''>
            <span className='font-bold text-main-text'>ZOMBIA</span>
        </div>
        <div className="grow max-w-250">
            <ul className='flex w-full items-center text-center justify-between  text-highlight-text'>
                <li className="flex-1 text-center">collections</li>
                <li className="flex-1 text-center">categories</li>
                <li className="flex-1 text-center">new arrivals</li>
                <li className="flex-1 text-center">about us</li>
            </ul>
        </div>
        <div>
            <ul className='flex w-full items-center text-center justify-between  text-highlight-text gap-3'>
                <li className="p-2 rounded-full bg-[#DBD5CE]"><Search size={15} /></li>
                <li className="p-2 rounded-full bg-[#DBD5CE]"><User size={15} /></li>
                <li className="p-2 rounded-full bg-[#DBD5CE]"><ShoppingBag  size={15} /></li>
            </ul>
        </div>
    </div>
  )
}

export default Navbar