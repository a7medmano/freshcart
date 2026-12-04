import { Component, ChangeDetectionStrategy } from '@angular/core';

import { CarouselModule, OwlOptions } from 'ngx-owl-carousel-o';

@Component({
    selector: 'main-slider',
    imports: [CarouselModule],
    templateUrl: './main-slider.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./main-slider.component.scss']
})
export class MainSliderComponent {

  customOptions: OwlOptions = {
    loop: true,
    mouseDrag: true,
    touchDrag: true,
    pullDrag: false,
    autoplay:true,
    autoplayTimeout:2000,
    autoplaySpeed:1000,
    dots: false,
    navSpeed: 700,
    navText: ['', ''],
    responsive: {
      0: {
        items: 1
      },
      400: {
        items: 1
      },
      740: {
        items: 1
      },
      940: {
        items: 1
      }
    },
    nav: true
  }

}
